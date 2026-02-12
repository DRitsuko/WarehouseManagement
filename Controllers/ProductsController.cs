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
    public class ProductsController : ControllerBase
    {
        private readonly WarehouseDbContext _context;

        public ProductsController(WarehouseDbContext context)
        {
            _context = context;
        }

        // GET: api/products
        [HttpGet]
        public async Task<ActionResult<IEnumerable<object>>> GetProducts(
            string? category = null,
            bool? lowStock = null,
            decimal? minPrice = null,
            decimal? maxPrice = null,
            string? search = null)
        {
            var products = await _context.Products
                .Include(p => p.WarehouseInventories)
                .ToListAsync();

            var result = products
                .Select(p => new
                {
                    p.Id,
                    p.Article,
                    p.Name,
                    p.Category,
                    p.Unit,
                    p.PurchasePrice,
                    p.RetailPrice,
                    p.MinStock,
                    CurrentStock = p.WarehouseInventories.Sum(wi => wi.Quantity)
                })
                .AsQueryable();

            if (!string.IsNullOrEmpty(category))
                result = result.Where(p => p.Category == category);

            if (lowStock == true)
                result = result.Where(p => p.CurrentStock < p.MinStock);

            if (minPrice.HasValue)
                result = result.Where(p => p.RetailPrice >= minPrice.Value);

            if (maxPrice.HasValue)
                result = result.Where(p => p.RetailPrice <= maxPrice.Value);

            if (!string.IsNullOrEmpty(search))
                result = result.Where(p => p.Article.Contains(search) || p.Name.Contains(search));

            return Ok(result.ToList());
        }

        // GET: api/products/{id}
        [HttpGet("{id}")]
        public async Task<ActionResult<object>> GetProduct(int id)
        {
            var product = await _context.Products
                .Include(p => p.WarehouseInventories)
                .FirstOrDefaultAsync(p => p.Id == id);

            if (product == null)
            {
                return NotFound();
            }

            return Ok(new
            {
                product.Id,
                product.Article,
                product.Name,
                product.Category,
                product.Unit,
                product.PurchasePrice,
                product.RetailPrice,
                product.MinStock,
                CurrentStock = product.WarehouseInventories.Sum(wi => wi.Quantity)
            });
        }

        // POST: api/products
        [HttpPost]
        [Authorize(Roles = "admin")]
        public async Task<ActionResult<Product>> PostProduct(Product product)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            // Check if article already exists
            if (_context.Products.Any(p => p.Article == product.Article))
                return BadRequest("Article already exists");

            _context.Products.Add(product);
            await _context.SaveChangesAsync();

            return CreatedAtAction("GetProduct", new { id = product.Id }, product);
        }

        // PUT: api/products/{id}
        [HttpPut("{id}")]
        [Authorize(Roles = "admin")]
        public async Task<IActionResult> PutProduct(int id, Product product)
        {
            if (id != product.Id)
            {
                return BadRequest();
            }

            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            // Check if article already exists for another product
            if (_context.Products.Any(p => p.Article == product.Article && p.Id != id))
                return BadRequest("Article already exists");

            _context.Entry(product).State = EntityState.Modified;

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateConcurrencyException)
            {
                if (!ProductExists(id))
                {
                    return NotFound();
                }
                else
                {
                    throw;
                }
            }

            return NoContent();
        }

        // DELETE: api/products/{id}
        [HttpDelete("{id}")]
        [Authorize(Roles = "admin")]
        public async Task<IActionResult> DeleteProduct(int id)
        {
            var product = await _context.Products.FindAsync(id);
            if (product == null)
            {
                return NotFound();
            }

            _context.Products.Remove(product);
            await _context.SaveChangesAsync();

            return NoContent();
        }

        private bool ProductExists(int id)
        {
            return _context.Products.Any(e => e.Id == id);
        }
    }
}
