using System.ComponentModel.DataAnnotations;

namespace WarehouseManagement.Models
{
    public class User
    {
        [Key]
        public int Id { get; set; }

        [Required]
        [StringLength(50)]
        public string Username { get; set; }

        [Required]
        [StringLength(255)]
        public string PasswordHash { get; set; }

        [Required]
        [StringLength(10)]
        public string Role { get; set; } // manager or admin

        [Required]
        public bool IsActive { get; set; } = true;

        [Required]
        public DateTime DateCreated { get; set; } = DateTime.Now;

        // Navigation properties
        public ICollection<UserWarehouse> UserWarehouses { get; set; } = new List<UserWarehouse>();
    }
}

