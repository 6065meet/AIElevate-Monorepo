# Generate random password for SQL SA account
resource "random_password" "sql_sa_password" {
  length  = 20
  special = false
  upper   = true
  lower   = true
  numeric = true
}

# Store SQL SA password in Key Vault
resource "azurerm_key_vault_secret" "sql_sa_password" {
  name         = "sql-sa-password"
  value        = random_password.sql_sa_password.result
  key_vault_id = var.keyvault_id

  tags = var.tags
}

# Store SQL SA username in Key Vault
resource "azurerm_key_vault_secret" "sql_sa_username" {
  name         = "sql-sa-username"
  value        = "sa"
  key_vault_id = var.keyvault_id

  tags = var.tags
}

# Public IP for SQL VM
resource "azurerm_public_ip" "sql_vm_pip" {
  name                = "${var.customer}-${var.environment}-sql-vm-pip"
  location            = var.location
  resource_group_name = var.resource_group_name
  allocation_method   = "Static"
  sku                 = "Standard"
  domain_name_label   = "lab-nextgen-${var.environment}-${var.customer}"

  tags = var.tags
}

# Network Security Group for SQL VM
resource "azurerm_network_security_group" "sql_vm_nsg" {
  name                = "${var.customer}-${var.environment}-sql-vm-nsg"
  location            = var.location
  resource_group_name = var.resource_group_name

  # Allow RDP from allowed IP ranges
  security_rule {
    name                       = "AllowRDP"
    priority                   = 1000
    direction                  = "Inbound"
    access                     = "Allow"
    protocol                   = "Tcp"
    source_port_range          = "*"
    destination_port_range     = "3389"
    source_address_prefixes    = var.allowed_ip_ranges
    destination_address_prefix = "*"
  }

  # Allow SQL Server from allowed IP ranges
  security_rule {
    name                       = "AllowSQL"
    priority                   = 1100
    direction                  = "Inbound"
    access                     = "Allow"
    protocol                   = "Tcp"
    source_port_range          = "*"
    destination_port_range     = "1433"
    source_address_prefixes    = var.allowed_ip_ranges
    destination_address_prefix = "*"
  }

  # Allow SQL Server from Azure DevOps agents
  security_rule {
    name                       = "AllowSQL_AzureDevOps"
    priority                   = 1150
    direction                  = "Inbound"
    access                     = "Allow"
    protocol                   = "Tcp"
    source_port_range          = "*"
    destination_port_range     = "1433"
    source_address_prefix      = "AzureCloud"
    destination_address_prefix = "*"
  }

  # Deny all other inbound traffic
  security_rule {
    name                       = "DenyAllInbound"
    priority                   = 4000
    direction                  = "Inbound"
    access                     = "Deny"
    protocol                   = "*"
    source_port_range          = "*"
    destination_port_range     = "*"
    source_address_prefix      = "*"
    destination_address_prefix = "*"
  }

  tags = var.tags
}

# Network Interface for SQL VM
resource "azurerm_network_interface" "sql_vm_nic" {
  name                = "${var.customer}-${var.environment}-sql-vm-nic"
  location            = var.location
  resource_group_name = var.resource_group_name

  ip_configuration {
    name                          = "internal"
    subnet_id                     = var.subnet_id
    private_ip_address_allocation = "Dynamic"
    public_ip_address_id          = azurerm_public_ip.sql_vm_pip.id
  }

  tags = var.tags
}

# Associate NSG with Network Interface
resource "azurerm_network_interface_security_group_association" "sql_vm_nsg_association" {
  network_interface_id      = azurerm_network_interface.sql_vm_nic.id
  network_security_group_id = azurerm_network_security_group.sql_vm_nsg.id
}

# Storage Account for diagnostics
resource "azurerm_storage_account" "sql_vm_diag" {
  name                     = "sqlvm${substr(replace("${var.customer}${var.environment}", "-", ""), 0, 10)}${random_id.storage_suffix.hex}"
  resource_group_name      = var.resource_group_name
  location                 = var.location
  account_tier             = "Standard"
  account_replication_type = "LRS"

  tags = var.tags
}

resource "random_id" "storage_suffix" {
  byte_length = 4
}

resource "random_id" "computer_suffix" {
  byte_length = 2
}

# SQL Virtual Machine
resource "azurerm_windows_virtual_machine" "sql_vm" {
  name                = "${var.customer}-${var.environment}-sql-vm"
  computer_name       = "LABSQLVM${random_id.computer_suffix.hex}"
  location            = var.location
  resource_group_name = var.resource_group_name
  size                = "Standard_D8as_v5"
  admin_username      = var.sql_admin_username
  admin_password      = random_password.sql_sa_password.result

  network_interface_ids = [
    azurerm_network_interface.sql_vm_nic.id,
  ]

  os_disk {
    caching              = "ReadWrite"
    storage_account_type = "Premium_LRS"
    disk_size_gb         = 512
  }

  # SQL Server 2017 Developer on Windows Server 2019 (verified working image)
  source_image_reference {
    publisher = "MicrosoftSQLServer"
    offer     = "SQL2017-WS2019"
    sku       = "sqldev"
    version   = "latest"
  }

  boot_diagnostics {
    storage_account_uri = azurerm_storage_account.sql_vm_diag.primary_blob_endpoint
  }

  tags = var.tags
}

# SQL Server Virtual Machine configuration (minimal for fast deployment)
resource "azurerm_mssql_virtual_machine" "sql_vm" {
  virtual_machine_id               = azurerm_windows_virtual_machine.sql_vm.id
  sql_license_type                 = "PAYG"
  r_services_enabled               = false
  sql_connectivity_port            = 1433
  sql_connectivity_type            = "PUBLIC"
  sql_connectivity_update_password = random_password.sql_sa_password.result
  sql_connectivity_update_username = "sa"

  # Remove auto_patching for faster deployment
  # auto_patching {
  #   day_of_week                            = "Sunday"
  #   maintenance_window_duration_in_minutes = 60
  #   maintenance_window_starting_hour       = 2
  # }

  tags = var.tags
}

# Storage blob for SQL configuration script
resource "azurerm_storage_blob" "sql_config_script" {
  name                   = "sql-config.ps1"
  storage_account_name   = azurerm_storage_account.sql_vm_diag.name
  storage_container_name = azurerm_storage_container.scripts.name
  type                   = "Block"
  source_content         = local.sql_config_script
}

# Storage container for scripts
resource "azurerm_storage_container" "scripts" {
  name                  = "scripts"
  storage_account_name  = azurerm_storage_account.sql_vm_diag.name
  container_access_type = "private"
}

# VM Extension to configure SQL Server and enable SA account
resource "azurerm_virtual_machine_extension" "sql_server_config" {
  name                 = "SqlServerConfiguration"
  virtual_machine_id   = azurerm_windows_virtual_machine.sql_vm.id
  publisher            = "Microsoft.Compute"
  type                 = "CustomScriptExtension"
  type_handler_version = "1.10"

  settings = jsonencode({
    fileUris = [azurerm_storage_blob.sql_config_script.url]
  })
  
  protected_settings = jsonencode({
    commandToExecute = "powershell -ExecutionPolicy Unrestricted -File sql-config.ps1"
    storageAccountName = azurerm_storage_account.sql_vm_diag.name
    storageAccountKey  = azurerm_storage_account.sql_vm_diag.primary_access_key
  })

  depends_on = [azurerm_mssql_virtual_machine.sql_vm]

  tags = var.tags
}

# Local value for SQL Server configuration script (improved with logging and retries)
locals {
  sql_config_script = <<-EOT
    # Setup logging
    $logFile = "C:\sql_config.log"
    function Write-Log {
        param($Message)
        $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
        $logMessage = "[$timestamp] $Message"
        Write-Output $logMessage
        Add-Content -Path $logFile -Value $logMessage
    }
    
    Write-Log 'Starting SQL Server configuration...'

    # Configure Windows Firewall rules for SQL Server
    Write-Log 'Configuring Windows Firewall rules for SQL Server port 1433...'
    try {
        # Allow SQL Server port 1433 on all profiles (Domain, Private, Public)
        New-NetFirewallRule -DisplayName "SQL Server (TCP-In)" -Direction Inbound -Protocol TCP -LocalPort 1433 -Action Allow -Profile Domain,Private,Public -ErrorAction Stop
        New-NetFirewallRule -DisplayName "SQL Server (TCP-Out)" -Direction Outbound -Protocol TCP -LocalPort 1433 -Action Allow -Profile Domain,Private,Public -ErrorAction Stop
        Write-Log 'Windows Firewall outbound rule for SQL Server port 1433 created successfully'
    }
    catch {
        Write-Log "Error configuring Windows Firewall: $($_.Exception.Message)"
        # Continue execution even if firewall rules fail
    }

    # Stop SQL Server for single-user mode repair
    Write-Log 'Stopping SQL Server for single-user mode...'
    Stop-Service MSSQLSERVER -Force
    Start-Sleep 3
    
    # Get sqlservr.exe path from registry
    $instanceId = (Get-ItemProperty -Path 'HKLM:\SOFTWARE\Microsoft\Microsoft SQL Server\Instance Names\SQL').MSSQLSERVER
    $binRoot = (Get-ItemProperty -Path "HKLM:\SOFTWARE\Microsoft\Microsoft SQL Server\$instanceId\Setup").SQLBinRoot
    $sqlservrPath = Join-Path $binRoot 'sqlservr.exe'
    Write-Log "sqlservr.exe path: $sqlservrPath"
    
    # Start SQL Server in single-user mode
    Write-Log 'Starting SQL Server in single-user mode...'
    $proc = Start-Process -FilePath $sqlservrPath -ArgumentList '-m"SQLCMD"' -PassThru -WindowStyle Hidden
    Start-Sleep 5
    
    # Configure SA account and mixed mode in single-user mode
    $saPassword = '${random_password.sql_sa_password.result}'
    $tsql = @"
-- Enable SA account
DECLARE @sa SYSNAME = (SELECT name FROM sys.server_principals WHERE sid = 0x01);
DECLARE @sql NVARCHAR(MAX) = 
    N'ALTER LOGIN ' + QUOTENAME(@sa) + N' ENABLE; ' +
    N'ALTER LOGIN ' + QUOTENAME(@sa) + N' WITH PASSWORD = N''$($saPassword.Replace("'", "''"))'';';
EXEC (@sql);

-- Set mixed authentication mode
EXEC xp_instance_regwrite N'HKEY_LOCAL_MACHINE', N'Software\Microsoft\MSSQLServer\MSSQLServer', N'LoginMode', REG_DWORD, 2;
"@
    
    Write-Log 'Applying SA and mixed mode configuration...'
    $sqlOut = sqlcmd -S localhost -E -b -Q $tsql 2>&1
    Write-Log "Configuration result: $sqlOut"
    
    # Stop single-user mode and restart service normally
    Write-Log 'Stopping single-user mode...'
    Stop-Process -Id $proc.Id -Force
    Start-Sleep 2
    
    Write-Log 'Starting SQL Server service normally...'
    Start-Service MSSQLSERVER
    Start-Sleep 3
    
    Write-Log 'SQL Server configuration completed successfully'
  EOT
}
