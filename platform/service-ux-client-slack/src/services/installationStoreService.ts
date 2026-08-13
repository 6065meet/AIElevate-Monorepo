import type { Installation, InstallationQuery } from '@slack/oauth'
import Database from './database'

const db = new Database()

export const storeInstallation = async (
  installation: Installation
): Promise<void> => {
  if (
    installation.isEnterpriseInstall &&
    installation.enterprise !== undefined
  ) {
    return await db.set(installation.enterprise.id, installation)
  }
  if (installation.team !== undefined) {
    return await db.set(installation.team.id, installation)
  }
  throw new Error('Failed saving installation data to installationStore')
}

export const fetchInstallation = async (
  installQuery: InstallationQuery<boolean>
): Promise<Installation> => {
  if (
    installQuery.isEnterpriseInstall &&
    installQuery.enterpriseId !== undefined
  ) {
    return await db.get(installQuery.enterpriseId)
  }
  if (installQuery.teamId !== undefined) {
    return await db.get(installQuery.teamId)
  }
  throw new Error('Failed fetching installation')
}

export const deleteInstallation = async (
  installQuery: InstallationQuery<boolean>
) => {
  if (
    installQuery.isEnterpriseInstall &&
    installQuery.enterpriseId !== undefined
  ) {
    return await db.delete(installQuery.enterpriseId)
  }
  if (installQuery.teamId !== undefined) {
    return await db.delete(installQuery.teamId)
  }
  throw new Error('Failed to delete installation')
}
