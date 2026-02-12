using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace WarehouseManagement.Models
{
    public class Product
    {
        [Key]
        public int Id { get; set; }

        [Required]
        [StringLength(50)]
        public string Article { get; set; }

        [Required]
        [StringLength(255)]
        public string Name { get; set; }

        [Required]
        [StringLength(100)]
        public string Category { get; set; }

        [Required]
        [StringLength(20)]
        public string Unit { get; set; }

        [Required]
        [Column(TypeName = "decimal(10,2)")]
        public decimal PurchasePrice { get; set; }

        [Required]
        [Column(TypeName = "decimal(10,2)")]
        public decimal RetailPrice { get; set; }

        [Required]
        public int MinStock { get; set; }

        // Navigation properties
        public ICollection<WarehouseOperation> WarehouseOperations { get; set; } = new List<WarehouseOperation>();
        public ICollection<WarehouseInventory> WarehouseInventories { get; set; } = new List<WarehouseInventory>();
        public ICollection<Reservation> Reservations { get; set; } = new List<Reservation>();
    }
}
