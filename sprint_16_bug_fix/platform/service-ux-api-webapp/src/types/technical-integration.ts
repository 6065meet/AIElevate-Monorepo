// TODO: update types when Technical Integration gets defined
export type TechnicalIntegration = {
  name: string
  id: string
}

export type TechnicalIntegrationRequest = {}

export type TechnicalIntegrationResponse = {
  technicalIntegration: TechnicalIntegration[]
}
