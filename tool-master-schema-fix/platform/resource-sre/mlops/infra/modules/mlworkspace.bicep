param name string
param location string
param storageAccountId string
param acrId string
param keyVaultId string
param appInsightsId string

resource mlWorkspace 'Microsoft.MachineLearningServices/workspaces@2024-04-01' = {
  name: name
  location: location
  identity: {
    type: 'SystemAssigned'
  }
  properties: {
    storageAccount: storageAccountId
    containerRegistry: acrId
    keyVault: keyVaultId
    applicationInsights: appInsightsId
    publicNetworkAccess: 'Enabled'
  }
}

output id string = mlWorkspace.id
output name string = mlWorkspace.name