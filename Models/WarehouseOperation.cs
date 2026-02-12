using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace WarehouseManagement.Models
{
    public class WarehouseOperation
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int ProductId { get; set; }

        [Required]
        [StringLength(20)]
        public string OperationType { get; set; } // приход, списание, перемещение, инвентаризация

        [Required]
        [Column(TypeName = "decimal(10,2)")]
        public decimal Quantity { get; set; }

        [Column(TypeName = "decimal(10,2)")]
        public decimal? PricePerUnit { get; set; }

        [StringLength(100)]
        public string DocumentNumber { get; set; }

        [StringLength(255)]
        public string Employee { get; set; }

        [Required]
        public DateTime DateOperation { get; set; } = DateTime.Now;

        public string Comment { get; set; }

        public int? SupplierId { get; set; }

        public string Reason { get; set; }

        // Warehouse information
        [Required]
        public int WarehouseId { get; set; } // Основной склад операции (приходи, списания, инвентаризации)

        public int? SourceWarehouseId { get; set; } // Склад источник (для перемещений)

        public int? DestinationWarehouseId { get; set; } // Склад назначения (для перемещений)

        // Navigation properties
        [ForeignKey("ProductId")]
        public Product Product { get; set; }

        [ForeignKey("SupplierId")]
        public Supplier Supplier { get; set; }

        [ForeignKey("WarehouseId")]
        public Warehouse Warehouse { get; set; }

        [ForeignKey("SourceWarehouseId")]
        public Warehouse SourceWarehouse { get; set; }

        [ForeignKey("DestinationWarehouseId")]
        public Warehouse DestinationWarehouse { get; set; }
    }
}
