using System.ComponentModel.DataAnnotations;

namespace WarehouseManagement.Models
{
    public class Warehouse
    {
        [Key]
        public int Id { get; set; }

        [Required]
        [StringLength(100)]
        public string Name { get; set; }

        [StringLength(255)]
        public string Address { get; set; }

        [StringLength(20)]
        public string Phone { get; set; }

        [Required]
        public bool IsActive { get; set; } = true;

        [Required]
        public DateTime DateCreated { get; set; } = DateTime.Now;

        // Navigation properties
        public ICollection<WarehouseInventory> Inventories { get; set; } = new List<WarehouseInventory>();
        public ICollection<UserWarehouse> Users { get; set; } = new List<UserWarehouse>();
        public ICollection<WarehouseOperation> Operations { get; set; } = new List<WarehouseOperation>();
    }
}
