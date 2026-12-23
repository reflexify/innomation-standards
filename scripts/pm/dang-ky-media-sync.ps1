<#
  Đăng ký ứng dụng Entra "media-sync" (hướng dẫn PM, mục 1.1–1.3) bằng Microsoft Graph PowerShell.

  Cần: tài khoản Application Administrator hoặc Global Administrator. Chạy trong Windows PowerShell hoặc PowerShell 7:
      powershell -ExecutionPolicy Bypass -File scripts\pm\dang-ky-media-sync.ps1

  Script làm:
    1. Cài module Microsoft.Graph.Authentication và Microsoft.Graph.Applications cho người dùng hiện tại (nếu chưa có).
    2. Mở trình duyệt để bạn đăng nhập (quyền tạm: Application.ReadWrite.All, DelegatedPermissionGrant.ReadWrite.All).
    3. Tạo ứng dụng "media-sync" (một tenant, public client, redirect http://localhost, bật public client flows),
       hoặc dùng lại nếu đã có ứng dụng cùng tên.
    4. Thêm quyền delegated Microsoft Graph: Sites.ReadWrite.All, User.Read, offline_access và cấp admin consent.
    5. In tenantId và clientId để điền vào plugins/innomation-dev/config/chuan.json.

  Không tạo secret, không in token. Chạy lại nhiều lần không tạo trùng.
#>
param(
  [string]$TenUngDung = 'media-sync'
)

$ErrorActionPreference = 'Stop'
$GraphAppId = '00000003-0000-0000-c000-000000000000'
$QuyenCan = @('Sites.ReadWrite.All', 'User.Read', 'offline_access')

foreach ($m in 'Microsoft.Graph.Authentication', 'Microsoft.Graph.Applications') {
  if (-not (Get-Module -ListAvailable -Name $m)) {
    Write-Host "Đang cài module $m (chỉ cho người dùng hiện tại)..."
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Install-Module $m -Scope CurrentUser -Force -AllowClobber
  }
  Import-Module $m
}

Write-Host 'Mở trình duyệt để đăng nhập bằng tài khoản quản trị...'
Connect-MgGraph -Scopes 'Application.ReadWrite.All', 'DelegatedPermissionGrant.ReadWrite.All' -NoWelcome
$ctx = Get-MgContext
Write-Host "Đã đăng nhập: $($ctx.Account) (tenant $($ctx.TenantId))"

# Tra id của từng quyền theo tên, không viết cứng.
$graphSp = Get-MgServicePrincipal -Filter "appId eq '$GraphAppId'"
$scopeIds = foreach ($q in $QuyenCan) {
  $s = $graphSp.Oauth2PermissionScopes | Where-Object { $_.Value -eq $q }
  if (-not $s) { throw "Không tìm thấy quyền $q của Microsoft Graph." }
  @{ Id = $s.Id; Type = 'Scope' }
}
$required = @(@{ ResourceAppId = $GraphAppId; ResourceAccess = @($scopeIds) })

$app = Get-MgApplication -Filter "displayName eq '$TenUngDung'" | Select-Object -First 1
if ($app) {
  Write-Host "Đã có ứng dụng '$TenUngDung' (clientId $($app.AppId)), cập nhật cấu hình..."
  Update-MgApplication -ApplicationId $app.Id `
    -SignInAudience 'AzureADMyOrg' `
    -IsFallbackPublicClient `
    -PublicClient @{ RedirectUris = @('http://localhost') } `
    -RequiredResourceAccess $required
} else {
  Write-Host "Tạo ứng dụng '$TenUngDung'..."
  $app = New-MgApplication -DisplayName $TenUngDung `
    -SignInAudience 'AzureADMyOrg' `
    -IsFallbackPublicClient `
    -PublicClient @{ RedirectUris = @('http://localhost') } `
    -RequiredResourceAccess $required
}

$sp = Get-MgServicePrincipal -Filter "appId eq '$($app.AppId)'" | Select-Object -First 1
if (-not $sp) { $sp = New-MgServicePrincipal -AppId $app.AppId }

# Admin consent cho cả tổ chức = một oauth2PermissionGrant loại AllPrincipals.
$scopeText = $QuyenCan -join ' '
$grant = Get-MgOauth2PermissionGrant -Filter "clientId eq '$($sp.Id)' and resourceId eq '$($graphSp.Id)' and consentType eq 'AllPrincipals'" | Select-Object -First 1
if ($grant) {
  Update-MgOauth2PermissionGrant -OAuth2PermissionGrantId $grant.Id -Scope $scopeText
} else {
  New-MgOauth2PermissionGrant -ClientId $sp.Id -ConsentType 'AllPrincipals' -ResourceId $graphSp.Id -Scope $scopeText | Out-Null
}

Disconnect-MgGraph | Out-Null

Write-Host ''
Write-Host 'Xong. Điền hai giá trị sau vào plugins/innomation-dev/config/chuan.json (mục sharepoint):'
Write-Host "  tenantId : $($ctx.TenantId)"
Write-Host "  clientId : $($app.AppId)"
Write-Host 'Hai giá trị này không phải bí mật. Kiểm tra trên https://entra.microsoft.com > App registrations > media-sync >'
Write-Host 'API permissions: ba quyền phải có dấu tích xanh "Granted".'
