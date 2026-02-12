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
    public class ReservationsController : ControllerBase
    {
        private readonly WarehouseDbContext _context;

        public ReservationsController(WarehouseDbContext context)
        {
            _context = context;
        }

        // GET: api/reservations
        [HttpGet]
        public async Task<ActionResult<IEnumerable<object>>> GetAll([FromQuery] string status = "reserved")
        {
            var query = _context.Reservations.AsQueryable();

            if (!string.IsNullOrWhiteSpace(status))
                query = query.Where(r => r.Status == status);

            var reservations = await query
                .Include(r => r.Product)
                .Include(r => r.Warehouse)
                .Select(r => new
                {
                    r.Id,
                    r.ProductId,
                    Product = new { r.Product.Id, r.Product.Article, r.Product.Name },
                    r.WarehouseId,
                    Warehouse = new { r.Warehouse.Id, r.Warehouse.Name },
                    r.Quantity,
                    r.OrderNumber,
                    r.Comment,
                    r.Status,
                    r.DateCreated,
                    r.DateCompleted
                })
                .OrderByDescending(r => r.DateCreated)
                .ToListAsync();

            return Ok(reservations);
        }

        // POST: api/reservations
        [HttpPost]
        public async Task<ActionResult<object>> Create(CreateReservationDto dto)
        {
            // Проверяем наличие товара и доступное количество
            var inventory = await _context.WarehouseInventories
                .FirstOrDefaultAsync(wi => wi.ProductId == dto.ProductId && wi.WarehouseId == dto.WarehouseId);

            if (inventory == null)
                return BadRequest("Товар не найден на складе");

            var available = inventory.Quantity - inventory.Reserved;
            if (available < dto.Quantity)
                return BadRequest($"Недостаточно товара. Доступно: {available}");

            var reservation = new Reservation
            {
                ProductId = dto.ProductId,
                WarehouseId = dto.WarehouseId,
                Quantity = dto.Quantity,
                OrderNumber = dto.OrderNumber,
                Comment = dto.Comment,
                Status = "reserved"
            };

            // Обновляем зарезервировано в инвентаре
            inventory.Reserved += dto.Quantity;
            inventory.LastUpdated = DateTime.Now;

            _context.Reservations.Add(reservation);
            _context.WarehouseInventories.Update(inventory);
            await _context.SaveChangesAsync();

            return CreatedAtAction(nameof(GetById), new { id = reservation.Id }, new
            {
                reservation.Id,
                reservation.ProductId,
                reservation.WarehouseId,
                reservation.Quantity,
                reservation.OrderNumber,
                reservation.Status,
                reservation.DateCreated
            });
        }

        // GET: api/reservations/{id}
        [HttpGet("{id}")]
        public async Task<ActionResult<object>> GetById(int id)
        {
            var reservation = await _context.Reservations
                .Include(r => r.Product)
                .Include(r => r.Warehouse)
                .Where(r => r.Id == id)
                .Select(r => new
                {
                    r.Id,
                    r.ProductId,
                    Product = new { r.Product.Id, r.Product.Article, r.Product.Name },
                    r.WarehouseId,
                    Warehouse = new { r.Warehouse.Id, r.Warehouse.Name },
                    r.Quantity,
                    r.OrderNumber,
                    r.Comment,
                    r.Status,
                    r.DateCreated,
                    r.DateCompleted
                })
                .FirstOrDefaultAsync();

            if (reservation == null)
                return NotFound();

            return Ok(reservation);
        }

        // PUT: api/reservations/{id}/complete
        [HttpPut("{id}/complete")]
        public async Task<IActionResult> Complete(int id)
        {
            var reservation = await _context.Reservations.FindAsync(id);
            if (reservation == null)
                return NotFound();

            if (reservation.Status != "reserved")
                return BadRequest("Можно завершить только зарезервированные товары");

            reservation.Status = "completed";
            reservation.DateCompleted = DateTime.Now;

            _context.Reservations.Update(reservation);
            await _context.SaveChangesAsync();

            return NoContent();
        }

        // PUT: api/reservations/{id}/cancel
        [HttpPut("{id}/cancel")]
        public async Task<IActionResult> Cancel(int id)
        {
            var reservation = await _context.Reservations.FindAsync(id);
            if (reservation == null)
                return NotFound();

            if (reservation.Status == "cancelled")
                return BadRequest("Это резервирование уже отменено");

            // Освобождаем зарезервированное количество
            var inventory = await _context.WarehouseInventories
                .FirstOrDefaultAsync(wi => wi.ProductId == reservation.ProductId && wi.WarehouseId == reservation.WarehouseId);

            if (inventory != null)
            {
                inventory.Reserved = Math.Max(0, inventory.Reserved - reservation.Quantity);
                inventory.LastUpdated = DateTime.Now;
                _context.WarehouseInventories.Update(inventory);
            }

            reservation.Status = "cancelled";
            _context.Reservations.Update(reservation);
            await _context.SaveChangesAsync();

            return NoContent();
        }
    }

    public class CreateReservationDto
    {
        public int ProductId { get; set; }
        public int WarehouseId { get; set; }
        public decimal Quantity { get; set; }
        public string OrderNumber { get; set; }
        public string Comment { get; set; }
    }
}
