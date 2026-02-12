using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WarehouseManagement.Data;
using WarehouseManagement.Models;

namespace WarehouseManagement.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class OperationsController : ControllerBase
    {
        private readonly WarehouseDbContext _context;

        public OperationsController(WarehouseDbContext context)
        {
            _context = context;
        }

        // GET: api/operations
        [HttpGet]
        public async Task<ActionResult<IEnumerable<object>>> GetOperations(
            DateTime? from = null,
            DateTime? to = null,
            string? operationType = null,
            int? productId = null,
            int? warehouseId = null)
        {
            var query = _context.WarehouseOperations
                .Include(o => o.Product)
                .Include(o => o.Warehouse)
                .AsQueryable();

            if (from.HasValue)
                query = query.Where(o => o.DateOperation >= from.Value);

            if (to.HasValue)
                query = query.Where(o => o.DateOperation <= to.Value);

            if (!string.IsNullOrEmpty(operationType))
                query = query.Where(o => o.OperationType == operationType);

            if (productId.HasValue)
                query = query.Where(o => o.ProductId == productId.Value);

            if (warehouseId.HasValue)
                query = query.Where(o => o.WarehouseId == warehouseId.Value);

            var operations = await query
                .OrderByDescending(o => o.DateOperation)
                .Select(o => new
                {
                    o.Id,
                    o.ProductId,
                    Product = new { o.Product.Id, o.Product.Article, o.Product.Name },
                    o.OperationType,
                    o.Quantity,
                    o.DocumentNumber,
                    o.DateOperation,
                    o.WarehouseId,
                    Warehouse = new { o.Warehouse.Id, o.Warehouse.Name }
                })
                .ToListAsync();

            return Ok(operations);
        }

        // POST: api/operations
        [HttpPost]
        public async Task<ActionResult<object>> PostOperation(OperationRequest request)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            var product = await _context.Products.FindAsync(request.ProductId);
            if (product == null)
                return NotFound("Product not found");

            var warehouse = await _context.Warehouses.FindAsync(request.WarehouseId);
            if (warehouse == null)
                return NotFound("Warehouse not found");

            // Get or create warehouse inventory
            var inventory = await _context.WarehouseInventories
                .FirstOrDefaultAsync(wi => wi.ProductId == request.ProductId && wi.WarehouseId == request.WarehouseId);

            if (inventory == null)
            {
                inventory = new WarehouseInventory
                {
                    ProductId = request.ProductId,
                    WarehouseId = request.WarehouseId,
                    Quantity = 0,
                    Reserved = 0
                };
                _context.WarehouseInventories.Add(inventory);
            }

            // Business logic for stock updates
            if (request.OperationType == "приход")
            {
                inventory.Quantity += request.Quantity;
            }
            else if (request.OperationType == "списание")
            {
                if (inventory.Quantity < request.Quantity)
                    return BadRequest("Insufficient stock for write-off");

                inventory.Quantity -= request.Quantity;
            }
            else if (request.OperationType == "инвентаризация")
            {
                inventory.Quantity = request.Quantity;
            }
            else if (request.OperationType == "перемещение")
            {
                if (!request.DestinationWarehouseId.HasValue)
                    return BadRequest("Destination warehouse required for transfer");

                if (inventory.Quantity < request.Quantity)
                    return BadRequest("Insufficient stock for transfer");

                inventory.Quantity -= request.Quantity;

                var destInventory = await _context.WarehouseInventories
                    .FirstOrDefaultAsync(wi => wi.ProductId == request.ProductId && wi.WarehouseId == request.DestinationWarehouseId.Value);

                if (destInventory == null)
                {
                    destInventory = new WarehouseInventory
                    {
                        ProductId = request.ProductId,
                        WarehouseId = request.DestinationWarehouseId.Value,
                        Quantity = request.Quantity,
                        Reserved = 0
                    };
                    _context.WarehouseInventories.Add(destInventory);
                }
                else
                {
                    destInventory.Quantity += request.Quantity;
                }

                destInventory.LastUpdated = DateTime.Now;
            }

            inventory.LastUpdated = DateTime.Now;

            var documentNumber = request.DocumentNumber;

            if (string.IsNullOrWhiteSpace(documentNumber))
            {
                var now = DateTime.Now;
                var prefix = $"WH-{now:yyyyMM}-";
                int attempts = 0;
                const int maxAttempts = 5;
                WarehouseOperation operation = null;

                while (true)
                {
                    var existingSuffixes = await _context.WarehouseOperations
                        .Where(o => o.DocumentNumber != null && o.DocumentNumber.StartsWith(prefix))
                        .Select(o => o.DocumentNumber.Substring(prefix.Length))
                        .ToListAsync();

                    int max = 0;
                    foreach (var s in existingSuffixes)
                        if (int.TryParse(s, out int v) && v > max) max = v;

                    var candidate = prefix + (max + 1).ToString("D3");

                    operation = new WarehouseOperation
                    {
                        ProductId = request.ProductId,
                        OperationType = request.OperationType,
                        Quantity = request.Quantity,
                        PricePerUnit = request.PricePerUnit,
                        DocumentNumber = candidate,
                        Employee = request.Employee,
                        Comment = request.Comment,
                        SupplierId = request.SupplierId,
                        Reason = request.Reason,
                        DateOperation = DateTime.Now,
                        WarehouseId = request.WarehouseId,
                        SourceWarehouseId = request.OperationType == "перемещение" ? request.WarehouseId : null,
                        DestinationWarehouseId = request.DestinationWarehouseId
                    };

                    _context.WarehouseOperations.Add(operation);
                    try
                    {
                        await _context.SaveChangesAsync();
                        return CreatedAtAction("GetOperations", new { id = operation.Id }, new
                        {
                            operation.Id,
                            operation.ProductId,
                            operation.OperationType,
                            operation.Quantity,
                            operation.DocumentNumber,
                            operation.DateOperation
                        });
                    }
                    catch (DbUpdateException)
                    {
                        _context.Entry(operation).State = EntityState.Detached;
                        attempts++;
                        if (attempts >= maxAttempts)
                            throw;

                        await Task.Delay(50);
                    }
                }
            }
            else
            {
                var operation = new WarehouseOperation
                {
                    ProductId = request.ProductId,
                    OperationType = request.OperationType,
                    Quantity = request.Quantity,
                    PricePerUnit = request.PricePerUnit,
                    DocumentNumber = documentNumber,
                    Employee = request.Employee,
                    Comment = request.Comment,
                    SupplierId = request.SupplierId,
                    Reason = request.Reason,
                    DateOperation = DateTime.Now,
                    WarehouseId = request.WarehouseId,
                    SourceWarehouseId = request.OperationType == "перемещение" ? request.WarehouseId : null,
                    DestinationWarehouseId = request.DestinationWarehouseId
                };

                _context.WarehouseOperations.Add(operation);
                await _context.SaveChangesAsync();

                return CreatedAtAction("GetOperations", new { id = operation.Id }, new
                {
                    operation.Id,
                    operation.ProductId,
                    operation.OperationType,
                    operation.Quantity,
                    operation.DocumentNumber,
                    operation.DateOperation
                });
            }
        }
    }

    public class OperationRequest
    {
        public int ProductId { get; set; }
        public int WarehouseId { get; set; }
        public string OperationType { get; set; }
        public decimal Quantity { get; set; }
        public decimal? PricePerUnit { get; set; }
        public string DocumentNumber { get; set; }
        public string Employee { get; set; }
        public string Comment { get; set; }
        public int? SupplierId { get; set; }
        public string Reason { get; set; }
        public int? DestinationWarehouseId { get; set; }
    }
}
