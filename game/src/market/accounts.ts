export const addresses = {
  "SOL": "ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu",
  "BTC": "71wtTRDY8Gxgw56bXFt2oc6qeAbTxzStdNiC425Z51sr",
  "ETH": "5vaYr1hpv8yrSpu8w3K95x22byYxUJCCNCSYJtqVWPvG",
  "BONK": "4WWpu2fva3uZjmZS95fezYFfoydmYi3PU7ApnqG9cYss",
  "WIF": "Cy6KSY9DCcJ5HiKL3H4ir6XiSC1PczCCJj7LEe9Y8A7x",
  "PENGU": "4guYu7di8tSfFgt7hWntxr2v4ZJLf6yp4X8Dq7ECEbqW",
  "JUP": "G2kZYbT2e2qig54RH8FY6G5ihq1QsxTZsNVuAZMV7AW2",
  "DOGE": "Gi5NTTpv9bzBQTgjKyqczJPtSbH1ojebLFgRrP3JKZYZ",
  "PEPE": "4vNPKfsD743Qixa993s4woso36m69H3uuqcnj6GMdH7x",
  "HYPE": "CxEkVoCUwSAprvAhdWRPH63JeioQVNDtyZYEMRXuLu6x",
  "FARTCOIN": "CVFcoSKcJZGMDv9xJWNERXxHjs7KcT3RYBPLCHdG2Jok",
  "USELESS": "Cwq6yGa9oYjp154NGQRrJWqjA2MceS39LKkyXqHaFuAk"
} as const
export const coins=Object.keys(addresses) as (keyof typeof addresses)[]
