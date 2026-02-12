using Microsoft.EntityFrameworkCore;
using WarehouseManagement.Models;

namespace WarehouseManagement.Data
{
    public class WarehouseDbContext : DbContext
    {
        public WarehouseDbContext(DbContextOptions<WarehouseDbContext> options) : base(options) { }

        public DbSet<Product> Products { get; set; }
        public DbSet<WarehouseOperation> WarehouseOperations { get; set; }
        public DbSet<Supplier> Suppliers { get; set; }
        public DbSet<User> Users { get; set; }
        public DbSet<Warehouse> Warehouses { get; set; }
        public DbSet<WarehouseInventory> WarehouseInventories { get; set; }
        public DbSet<Reservation> Reservations { get; set; }
        public DbSet<UserWarehouse> UserWarehouses { get; set; }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            // Configure relationships
            modelBuilder.Entity<WarehouseOperation>()
                .HasOne(wo => wo.Product)
                .WithMany(p => p.WarehouseOperations)
                .HasForeignKey(wo => wo.ProductId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<WarehouseOperation>()
                .HasOne(wo => wo.Warehouse)
                .WithMany(w => w.Operations)
                .HasForeignKey(wo => wo.WarehouseId)
                .OnDelete(DeleteBehavior.Restrict);

            modelBuilder.Entity<WarehouseOperation>()
                .HasOne(wo => wo.SourceWarehouse)
                .WithMany()
                .HasForeignKey(wo => wo.SourceWarehouseId)
                .OnDelete(DeleteBehavior.Restrict);

            modelBuilder.Entity<WarehouseOperation>()
                .HasOne(wo => wo.DestinationWarehouse)
                .WithMany()
                .HasForeignKey(wo => wo.DestinationWarehouseId)
                .OnDelete(DeleteBehavior.Restrict);

            // WarehouseInventory relationships
            modelBuilder.Entity<WarehouseInventory>()
                .HasOne(wi => wi.Product)
                .WithMany(p => p.WarehouseInventories)
                .HasForeignKey(wi => wi.ProductId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<WarehouseInventory>()
                .HasOne(wi => wi.Warehouse)
                .WithMany(w => w.Inventories)
                .HasForeignKey(wi => wi.WarehouseId)
                .OnDelete(DeleteBehavior.Cascade);

            // Unique constraint: one entry per product per warehouse
            modelBuilder.Entity<WarehouseInventory>()
                .HasIndex(wi => new { wi.ProductId, wi.WarehouseId })
                .IsUnique();

            // Reservation relationships
            modelBuilder.Entity<Reservation>()
                .HasOne(r => r.Product)
                .WithMany(p => p.Reservations)
                .HasForeignKey(r => r.ProductId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<Reservation>()
                .HasOne(r => r.Warehouse)
                .WithMany()
                .HasForeignKey(r => r.WarehouseId)
                .OnDelete(DeleteBehavior.Cascade);

            // UserWarehouse relationships
            modelBuilder.Entity<UserWarehouse>()
                .HasOne(uw => uw.User)
                .WithMany(u => u.UserWarehouses)
                .HasForeignKey(uw => uw.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<UserWarehouse>()
                .HasOne(uw => uw.Warehouse)
                .WithMany(w => w.Users)
                .HasForeignKey(uw => uw.WarehouseId)
                .OnDelete(DeleteBehavior.Cascade);

            // Unique constraint: user per warehouse
            modelBuilder.Entity<UserWarehouse>()
                .HasIndex(uw => new { uw.UserId, uw.WarehouseId })
                .IsUnique();

            // Ensure document numbers are unique
            modelBuilder.Entity<WarehouseOperation>()
                .HasIndex(wo => wo.DocumentNumber)
                .IsUnique();
        }
    }
}
