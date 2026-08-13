export const breakdownAggs = {
  potential_revenue: {
    breakdown: {
      nested: { path: 'services' },
      aggs: {
        services_total_potential: {
          sum: { field: 'services.payment.potential_amount' }
        },
        services_total_collected: {
          sum: { field: 'services.payment.paid_amount' }
        },
        to_claims: {
          reverse_nested: {},
          aggs: {
            payers: {
              terms: { field: 'payer.name', size: 1000 },
              aggs: {
                to_services: {
                  nested: { path: 'services' },
                  aggs: {
                    total_potential: {
                      sum: { field: 'services.payment.potential_amount' }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  },
  denied_claims: {
    breakdown: {
      terms: {
        field: 'payer.name',
        size: 1000,
        order: { _count: 'desc' }
      }
    }
  },
  claim_value: {
    breakdown: {
      nested: { path: 'services' },
      aggs: {
        services_total: {
          sum: { field: 'services.payment.billed_amount' }
        },
        to_claims: {
          reverse_nested: {},
          aggs: {
            payers: {
              terms: { field: 'payer.name', size: 1000 },
              aggs: {
                to_services: {
                  nested: { path: 'services' },
                  aggs: {
                    total_billed: {
                      sum: { field: 'services.payment.billed_amount' }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  },
  revenue_recollection_rate: {
    first_pass_claims: {
      filter: {
        bool: {
          must_not: [
            {
              nested: {
                path: 'services',
                query: {
                  range: { 'services.payment.denied_amount': { gt: 0 } }
                }
              }
            },
            {
              nested: {
                path: 'services.adjustments',
                query: {
                  exists: { field: 'services.adjustments.type' }
                }
              }
            }
          ]
        }
      }
    },

    total_claims: {
      cardinality: { field: 'id' }
    }
  },
  accounts_receivable: {
    breakdown: {
      range: {
        field: 'accounts_receivable',
        keyed: true,
        ranges: [
          { key: '0-30', from: 0, to: 30.5 },
          { key: '31-60', from: 30.5, to: 60.5 },
          { key: '61-90', from: 60.5, to: 90.5 },
          { key: '>90', from: 90.5 }
        ]
      }
    }
  },
  write_off_ratio: {
    breakdown: {
      nested: { path: 'services.adjustments' },
      aggs: {
        by_carc: {
          terms: {
            field: 'services.adjustments.carc_code',
            size: 1000,
            order: { total_amount: 'desc' }
          },
          aggs: {
            total_amount: {
              sum: { field: 'services.adjustments.amount' }
            }
          }
        }
      }
    }
  },
  total_revenue: {},
  denial_code: {}
}
