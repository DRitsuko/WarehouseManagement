using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WarehouseManagement.Data;
using WarehouseManagement.Models;
using CsvHelper;
using System.Globalization;
using System.IO;

namespace WarehouseManagement.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class ReportsController : ControllerBase
    {
        private readonly WarehouseDbContext _context;

        public ReportsController(WarehouseDbContext context)
        {
            _context = context;
        }

        // GET: api/reports/abc?format=json
        [HttpGet("abc")]
        public async Task<IActionResult> GetAbcAnalysis(string format = "json")
        {
            var operations = await _context.WarehouseOperations
                .Include(o => o.Product)
                .ToListAsync();

            var productTurnover = operations
                .Where(o => o.OperationType == "списание") // Assuming sales/write-offs represent turnover
                .GroupBy(o => o.ProductId)
                .Select(g => new
                {
                    ProductId = g.Key,
                    Product = g.First().Product,
                    Turnover = g.Sum(o => o.Quantity * (o.PricePerUnit ?? 0))
                })
                .OrderByDescending(pt => pt.Turnover)
                .ToList();

            var totalTurnover = productTurnover.Sum(pt => pt.Turnover);
            var cumulativeTurnover = 0m;
            var result = new List<AbcAnalysisItem>();

            foreach (var item in productTurnover)
            {
                cumulativeTurnover += item.Turnover;
                var percentage = totalTurnover > 0 ? (cumulativeTurnover / totalTurnover) * 100 : 0;

                string category;
                if (percentage <= 80) category = "A";
                else if (percentage <= 95) category = "B";
                else category = "C";

                result.Add(new AbcAnalysisItem
                {
                    ProductId = item.ProductId,
                    Article = item.Product.Article,
                    Name = item.Product.Name,
                    Turnover = item.Turnover,
                    CumulativePercentage = percentage,
                    Category = category
                });
            }

            if (format.ToLower() == "csv")
            {
                var csv = new StringWriter();
                using (var writer = new CsvWriter(csv, CultureInfo.InvariantCulture))
                {
                    writer.WriteRecords(result);
                }
                return File(System.Text.Encoding.UTF8.GetBytes(csv.ToString()), "text/csv", "abc_analysis.csv");
            }
            return Ok(result);
        }

        // GET: api/reports/movement?from=2023-01-01&to=2023-12-31&format=json
        [HttpGet("movement")]
        public async Task<IActionResult> GetMovementReport(DateTime from, DateTime to, string format = "json")
        {
            var operations = await _context.WarehouseOperations
                .Include(o => o.Product)
                .Where(o => o.DateOperation >= from && o.DateOperation <= to)
                .ToListAsync();

            var result = operations
                .GroupBy(o => o.ProductId)
                .Select(g => new MovementReportItem
                {
                    ProductId = g.Key,
                    Article = g.First().Product.Article,
                    Name = g.First().Product.Name,
                    Incoming = g.Where(o => o.OperationType == "приход").Sum(o => o.Quantity),
                    Outgoing = g.Where(o => o.OperationType == "списание").Sum(o => o.Quantity),
                    NetMovement = g.Where(o => o.OperationType == "приход").Sum(o => o.Quantity) -
                                  g.Where(o => o.OperationType == "списание").Sum(o => o.Quantity)
                })
                .ToList();

            if (format.ToLower() == "csv")
            {
                var csv = new StringWriter();
                using (var writer = new CsvWriter(csv, CultureInfo.InvariantCulture))
                {
                    writer.WriteRecords(result);
                }
                return File(System.Text.Encoding.UTF8.GetBytes(csv.ToString()), "text/csv", "movement_report.csv");
            }
            return Ok(result);
        }

        // GET: api/reports/movement/product/{productId}?from=2023-01-01&to=2023-01-31
        [HttpGet("movement/product/{productId}")]
        public async Task<IActionResult> GetMovementForProduct(int productId, DateTime from, DateTime to)
        {
            var ops = await _context.WarehouseOperations
                .Where(o => o.ProductId == productId && o.DateOperation >= from && o.DateOperation <= to)
                .ToListAsync();

            var daily = ops
                .GroupBy(o => o.DateOperation.Date)
                .Select(g => new
                {
                    Date = g.Key,
                    Incoming = g.Where(o => o.OperationType == "приход").Sum(o => o.Quantity),
                    Outgoing = g.Where(o => o.OperationType == "списание").Sum(o => o.Quantity)
                })
                .OrderBy(x => x.Date)
                .ToList();

            return Ok(daily);
        }

        [HttpGet("turnover")]
        public async Task<IActionResult> GetTurnoverReport(DateTime? from = null, DateTime? to = null, string format = "json")
        {
            var startDate = from ?? DateTime.Now.AddMonths(-1);
            var endDate = to ?? DateTime.Now;

            var operations = await _context.WarehouseOperations
                .Include(o => o.Product)
                .Where(o => o.DateOperation >= startDate && o.DateOperation <= endDate)
                .ToListAsync();

            var products = await _context.Products
                .Include(p => p.WarehouseInventories)
                .ToListAsync();

            var result = operations
                .GroupBy(o => o.ProductId)
                .Select(g => new TurnoverReportItem
                {
                    ProductId = g.Key,
                    Article = g.First().Product.Article,
                    Name = g.First().Product.Name,
                    OpeningStock = 0, // Simplified, would need historical data
                    Incoming = g.Where(o => o.OperationType == "приход").Sum(o => o.Quantity),
                    Outgoing = g.Where(o => o.OperationType == "списание").Sum(o => o.Quantity),
                    ClosingStock = products.FirstOrDefault(p => p.Id == g.Key)?.WarehouseInventories.Sum(wi => wi.Quantity) ?? 0
                })
                .ToList();

            if (format.ToLower() == "csv")
            {
                var csv = new StringWriter();
                using (var writer = new CsvWriter(csv, CultureInfo.InvariantCulture))
                {
                    writer.WriteRecords(result);
                }
                return File(System.Text.Encoding.UTF8.GetBytes(csv.ToString()), "text/csv", "turnover_report.csv");
            }
            return Ok(result);
        }
    }

    public class AbcAnalysisItem
    {
        public int ProductId { get; set; }
        public string Article { get; set; }
        public string Name { get; set; }
        public decimal Turnover { get; set; }
        public decimal CumulativePercentage { get; set; }
        public string Category { get; set; }
    }

    public class MovementReportItem
    {
        public int ProductId { get; set; }
        public string Article { get; set; }
        public string Name { get; set; }
        public decimal Incoming { get; set; }
        public decimal Outgoing { get; set; }
        public decimal NetMovement { get; set; }
    }

    public class TurnoverReportItem
    {
        public int ProductId { get; set; }
        public string Article { get; set; }
        public string Name { get; set; }
        public decimal OpeningStock { get; set; }
        public decimal Incoming { get; set; }
        public decimal Outgoing { get; set; }
        public decimal ClosingStock { get; set; }
    }
}
