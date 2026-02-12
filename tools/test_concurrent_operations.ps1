Param(
    [string]$BaseUrl = 'http://localhost:5044',
    [string]$Username = 'admin',
    [string]$Password = 'password',
    [int]$Concurrency = 20,
    [int]$ProductId = 1,
    [string]$OperationType = 'приход',
    [int]$Quantity = 1
)

Write-Host "Obtaining token for $Username..."
$login = @{ Username = $Username; Password = $Password } | ConvertTo-Json
try {
    $resp = Invoke-RestMethod -Uri "$BaseUrl/api/auth/login" -Method Post -Body $login -ContentType 'application/json' -ErrorAction Stop
} catch {
    Write-Error "Login failed: $($_.Exception.Message)"
    exit 1
}
$token = $resp.Token
Write-Host "Token received. Starting $Concurrency concurrent requests to $BaseUrl/api/operations"

$jobs = @()
for ($i=0; $i -lt $Concurrency; $i++) {
    $body = @{ 
        ProductId = $ProductId; 
        OperationType = $OperationType; 
        Quantity = $Quantity; 
        PricePerUnit = 1.0; 
        Employee = "concurrent_test_$i"; 
        Comment = "Concurrent test $i"; 
        DocumentNumber = "" 
    } | ConvertTo-Json

    $jobs += Start-Job -ScriptBlock {
        param($BaseUrl, $token, $body, $i)
        try {
            $r = Invoke-RestMethod -Uri "$BaseUrl/api/operations" -Method Post -Headers @{ Authorization = "Bearer $token" } -Body $body -ContentType 'application/json' -ErrorAction Stop
            return @{ Index = $i; Status = 'Created'; Id = $r.Id }
        } catch {
            $status = 'Error'
            if ($_.Exception.Response -ne $null) {
                try { $code = ($_.Exception.Response.StatusCode).Value__ } catch { $code = 'Unknown' }
                $status = "$code"
            }
            return @{ Index = $i; Status = $status; Message = $_.Exception.Message }
        }
    } -ArgumentList $BaseUrl, $token, $body, $i
}

Receive-Job -Job (Wait-Job -Job $jobs) -Keep | ForEach-Object { $_ } | Group-Object -Property Status | ForEach-Object {
    Write-Host "Status: $($_.Name) Count: $($_.Count)"
}

# Cleanup jobs
$jobs | ForEach-Object { Remove-Job -Job $_ }
Write-Host "Done."
