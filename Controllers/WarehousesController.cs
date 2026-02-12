using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WarehouseManagement.Data;
using WarehouseManagement.Models;

namespace WarehouseManagement.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class WarehousesController : ControllerBase
    {
        private readonly WarehouseDbContext _context;

        public WarehousesController(WarehouseDbContext context)
        {
            _context = context;
        }

        // GET: api/warehouses
        [HttpGet]
        public async Task<ActionResult<IEnumerable<object>>> GetAll()
        {
            var warehouses = await _context.Warehouses
                .Where(w => w.IsActive)
                .Select(w => new
                {
                    w.Id,
                    w.Name,
                    w.Address,
                    w.Phone,
                    w.IsActive,
                    w.DateCreated
                })
                .OrderBy(w => w.Name)
                .ToListAsync();

            return Ok(warehouses);
        }

        // GET: api/warehouses/{id}
        [HttpGet("{id}")]
        public async Task<ActionResult<object>> GetById(int id)
        {
            var warehouse = await _context.Warehouses
                .Where(w => w.Id == id)
                .Select(w => new
                {
                    w.Id,
                    w.Name,
                    w.Address,
                    w.Phone,
                    w.IsActive,
                    w.DateCreated,
                    InventoryCount = w.Inventories.Count,
                    UserCount = w.Users.Count
                })
                .FirstOrDefaultAsync();

            if (warehouse == null)
                return NotFound();

            return Ok(warehouse);
        }

        // GET: api/warehouses/{id}/inventory
        [HttpGet("{id}/inventory")]
        public async Task<ActionResult<IEnumerable<object>>> GetInventory(int id)
        {
            var inventory = await _context.WarehouseInventories
                .Where(wi => wi.WarehouseId == id && wi.Quantity > 0)
                .Include(wi => wi.Product)
                .Select(wi => new
                {
                    wi.Id,
                    wi.ProductId,
                    Product = new
                    {
                        wi.Product.Id,
                        wi.Product.Article,
                        wi.Product.Name,
                        wi.Product.Category,
                        wi.Product.Unit,
                        wi.Product.RetailPrice,
                        wi.Product.MinStock
                    },
                    wi.Quantity,
                    wi.Reserved,
                    Available = wi.Quantity - wi.Reserved,
                    wi.LastUpdated
                })
                .ToListAsync();

            return Ok(inventory);
        }

        // POST: api/warehouses
        [HttpPost]
        [Authorize(Roles = "admin")]
        public async Task<ActionResult<object>> Create(CreateWarehouseDto dto)
        {
            var warehouse = new Warehouse
            {
                Name = dto.Name,
                Address = dto.Address,
                Phone = dto.Phone,
                IsActive = true
            };

            _context.Warehouses.Add(warehouse);
            await _context.SaveChangesAsync();

            return CreatedAtAction(nameof(GetById), new { id = warehouse.Id }, new
            {
                warehouse.Id,
                warehouse.Name,
                warehouse.Address,
                warehouse.Phone,
                warehouse.IsActive,
                warehouse.DateCreated
            });
        }

        // PUT: api/warehouses/{id}
        [HttpPut("{id}")]
        [Authorize(Roles = "admin")]
        public async Task<IActionResult> Update(int id, UpdateWarehouseDto dto)
        {
            var warehouse = await _context.Warehouses.FindAsync(id);
            if (warehouse == null)
                return NotFound();

            if (!string.IsNullOrWhiteSpace(dto.Name))
                warehouse.Name = dto.Name;
            if (!string.IsNullOrWhiteSpace(dto.Address))
                warehouse.Address = dto.Address;
            if (!string.IsNullOrWhiteSpace(dto.Phone))
                warehouse.Phone = dto.Phone;
            if (dto.IsActive.HasValue)
                warehouse.IsActive = dto.IsActive.Value;

            _context.Warehouses.Update(warehouse);
            await _context.SaveChangesAsync();

            return NoContent();
        }
    }

    public class CreateWarehouseDto
    {
        public string Name { get; set; }
        public string Address { get; set; }
        public string Phone { get; set; }
    }

    public class UpdateWarehouseDto
    {
        public string Name { get; set; }
        public string Address { get; set; }
        public string Phone { get; set; }
        public bool? IsActive { get; set; }
    }
}
