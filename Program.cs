using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using System.IO;
using System.Text;
using System.Text.Json.Serialization;
using WarehouseManagement.Data;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles;
        options.JsonSerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
    });
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// Add DbContext
builder.Services.AddDbContext<WarehouseDbContext>(options =>
    options.UseSqlite(builder.Configuration.GetConnectionString("DefaultConnection")));

// Add JWT Authentication
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidAudience = builder.Configuration["Jwt:Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(builder.Configuration["Jwt:Key"]))
        };
    });

// Add CORS
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAll", policy =>
    {
        policy.AllowAnyOrigin()
              .AllowAnyMethod()
              .AllowAnyHeader();
    });
});

var app = builder.Build();

// Ensure database is created and seeded
using (var scope = app.Services.CreateScope())
{
    var context = scope.ServiceProvider.GetRequiredService<WarehouseDbContext>();
    context.Database.EnsureCreated();

    // Execute seed.sql
    string seedSql = File.ReadAllText("seed.sql");
    context.Database.ExecuteSqlRaw(seedSql);

    // Clean duplicate DocumentNumber entries (if any) — keep first, reassign others
    // Fetch all operations with document numbers and find duplicates client-side
    var allOps = context.WarehouseOperations
        .Where(o => o.DocumentNumber != null)
        .Select(o => new { o.Id, o.DocumentNumber })
        .ToList();

    var duplicateGroups = allOps
        .GroupBy(a => a.DocumentNumber)
        .Where(g => g.Count() > 1)
        .ToList();

    if (duplicateGroups.Any())
    {
        Console.WriteLine($"Found {duplicateGroups.Count} duplicate DocumentNumber groups. Cleaning...");
        using var tx = context.Database.BeginTransaction();

        // Prepare deterministic sequential candidates using single month prefix
        var now = DateTime.Now;
        var prefix = $"WH-{now:yyyyMM}-";
        var existingSuffixes = context.WarehouseOperations
            .Where(x => x.DocumentNumber != null && x.DocumentNumber.StartsWith(prefix))
            .Select(x => x.DocumentNumber.Substring(prefix.Length))
            .ToList();

        int maxGlobal = 0;
        foreach (var s in existingSuffixes)
            if (int.TryParse(s, out int v) && v > maxGlobal) maxGlobal = v;

        int counter = maxGlobal;
        var used = new HashSet<string>(existingSuffixes);

        // Collect all duplicate entries (skip first per group) and reassign sequentially
        var allToReassign = new List<int>();
        foreach (var g in duplicateGroups)
        {
            var ids = g.Select(x => x.Id).OrderBy(id => id).ToList();
            // skip first id (keep original)
            allToReassign.AddRange(ids.Skip(1));
        }

        foreach (var id in allToReassign)
        {
            var o = context.WarehouseOperations.Find(id);
            if (o == null) continue;

            // Generate next unique candidate
            string candidate;
            do
            {
                counter++;
                candidate = prefix + counter.ToString("D3");
            } while (used.Contains(candidate));

            used.Add(candidate);
            o.DocumentNumber = candidate;
            context.WarehouseOperations.Update(o);
        }

        context.SaveChanges();
        tx.Commit();
        Console.WriteLine("Duplicate DocumentNumber cleanup completed.");
    }

    // Ensure unique index on DocumentNumber for concurrency-safety
    try
    {
        context.Database.ExecuteSqlRaw("CREATE UNIQUE INDEX IF NOT EXISTS IX_WarehouseOperations_DocumentNumber ON WarehouseOperations(DocumentNumber);");
    }
    catch (Exception ex)
    {
        // If there are still issues creating the index, log and continue
        Console.WriteLine("Warning: Could not create unique index IX_WarehouseOperations_DocumentNumber: " + ex.Message);
    }
}

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();

app.UseStaticFiles();

app.UseCors("AllowAll");

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

// Serve index.html as default
app.MapFallbackToFile("index.html");

app.Run();
