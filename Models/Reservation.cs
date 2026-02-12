using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace WarehouseManagement.Models
{
    public class Reservation
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int ProductId { get; set; }

        [Required]
        public int WarehouseId { get; set; }

        [Required]
        [Column(TypeName = "decimal(10,2)")]
        public decimal Quantity { get; set; }

        [Required]
        [StringLength(100)]
        public string OrderNumber { get; set; }

        [StringLength(255)]
        public string Comment { get; set; }

        [Required]
        [StringLength(20)]
        public string Status { get; set; } = "reserved"; // reserved, completed, cancelled

        [Required]
        public DateTime DateCreated { get; set; } = DateTime.Now;

        public DateTime? DateCompleted { get; set; }

        // Navigation properties
        [ForeignKey("ProductId")]
        public Product Product { get; set; }

        [ForeignKey("WarehouseId")]
        public Warehouse Warehouse { get; set; }
    }
}
