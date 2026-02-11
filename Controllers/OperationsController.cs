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
        public async Task<ActionResult<IEnumerable<WarehouseOperation>>> GetOperations(
            DateTime? from = null,
            DateTime? to = null,
            string? operationType = null,
            int? productId = null)
        {
            var query = _context.WarehouseOperations.Include(o => o.Product).AsQueryable();

            if (from.HasValue)
                query = query.Where(o => o.DateOperation >= from.Value);

            if (to.HasValue)
                query = query.Where(o => o.DateOperation <= to.Value);

            if (!string.IsNullOrEmpty(operationType))
                query = query.Where(o => o.OperationType == operationType);

            if (productId.HasValue)
                query = query.Where(o => o.ProductId == productId.Value);

            return await query.OrderByDescending(o => o.DateOperation).ToListAsync();
        }

        // POST: api/operations
        [HttpPost]
        public async Task<ActionResult<WarehouseOperation>> PostOperation(OperationRequest request)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            var product = await _context.Products.FindAsync(request.ProductId);
            if (product == null)
                return NotFound("Product not found");

            // Business logic for stock updates
            if (request.OperationType == "приход")
            {
                product.CurrentStock += (int)request.Quantity;
            }
            else if (request.OperationType == "списание")
            {
                if (product.CurrentStock < (int)request.Quantity)
                    return BadRequest("Insufficient stock for write-off");

                product.CurrentStock -= (int)request.Quantity;
            }
            else if (request.OperationType == "инвентаризация")
            {
                // For inventory, set current stock to the specified quantity
                product.CurrentStock = (int)request.Quantity;
            }
            // For "перемещение", we might not change stock here, or handle differently

            // Auto-generate document number if not provided: WH-{YYYYMM}-{NNN}
            var documentNumber = request.DocumentNumber;
            if (string.IsNullOrWhiteSpace(documentNumber))
            {
                var now = DateTime.Now;
                var prefix = $"WH-{now:yyyyMM}-";
                var existingDocs = await _context.WarehouseOperations
                    .Where(o => o.DocumentNumber != null && o.DocumentNumber.StartsWith(prefix))
                    .Select(o => o.DocumentNumber)
                    .ToListAsync();

                int max = 0;
                foreach (var d in existingDocs)
                {
                    if (d.Length > prefix.Length)
                    {
                        var suffix = d.Substring(prefix.Length);
                        if (int.TryParse(suffix, out int v) && v > max) max = v;
                    }
                }

                documentNumber = prefix + (max + 1).ToString("D3");
            }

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
                DateOperation = DateTime.Now
            };

            _context.WarehouseOperations.Add(operation);
            await _context.SaveChangesAsync();

            return CreatedAtAction("GetOperations", new { id = operation.Id }, operation);
        }
    }

    public class OperationRequest
    {
        public int ProductId { get; set; }
        public string OperationType { get; set; } // приход, списание, инвентаризация
        public decimal Quantity { get; set; }
        public decimal? PricePerUnit { get; set; }
        public string DocumentNumber { get; set; }
        public string Employee { get; set; }
        public string Comment { get; set; }
        public int? SupplierId { get; set; }
        public string Reason { get; set; }
    }
}
