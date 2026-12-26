function average(prices) {
  'use trace'
  let sum = 0
  for (let i = 0; i <= prices.length; i++) {
    sum += prices[i]
  }
  return sum / prices.length
}

console.log('Average:', average([10, 20]))
