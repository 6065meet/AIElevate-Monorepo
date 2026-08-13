targetScope = 'subscription'

@description('Environment name')
param environment string

@description('Azure region')
param location string

@description('Region short code for resource naming')
param locationCode string

var resourceGroupName = 'ml-${environment}-${locationCode}'
var baseName = 'ml${environment}${locationCode}'
var baseNameHyphen = 'ml-${environment}-${locationCode}'

resource rg 'Microsoft.Resources/resourceGroups@2023-07-01' = {
  name: resourceGroupName
  location: location
}

module logAnalytics 'modules/loganalytics.bicep' = {
  name: 'logAnalytics'
  scope: rg
  params: {
    name: '${baseNameHyphen}-law'
    location: location
  }
}

module appInsights 'modules/appinsights.bicep' = {
  name: 'appInsights'
  scope: rg
  params: {
    name: '${baseNameHyphen}-appi'
    location: location
    logAnalyticsWorkspaceId: logAnalytics.outputs.id
  }
}

module storage 'modules/storage.bicep' = {
  name: 'storage'
  scope: rg
  params: {
    name: '${baseName}store'
    location: location
  }
}

module acr 'modules/acr.bicep' = {
  name: 'acr'
  scope: rg
  params: {
    name: '${baseName}acr'
    location: location
  }
}

module keyVault 'modules/keyvault.bicep' = {
  name: 'keyVault'
  scope: rg
  params: {
    name: '${baseNameHyphen}-kv'
    location: location
  }
}

module mlWorkspace 'modules/mlworkspace.bicep' = {
  name: 'mlWorkspace'
  scope: rg
  params: {
    name: '${baseNameHyphen}-mlw'
    location: location
    storageAccountId: storage.outputs.id
    acrId: acr.outputs.id
    keyVaultId: keyVault.outputs.id
    appInsightsId: appInsights.outputs.id
  }
}