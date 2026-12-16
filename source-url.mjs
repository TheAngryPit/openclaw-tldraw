export function sourceUrl(value) {
  const invalid = () => { throw Error('Use an HTTPS source without embedded credentials, or an empty string to remove it.') }
  if (value === '') return ''
  if (typeof value !== 'string' || value.length > 2048 || !/^https:\/\//i.test(value) || /[\s\\]/.test(value)) invalid()
  let url
  try { url = new URL(value) } catch { invalid() }
  if (url.username || url.password || url.href.length > 2048) invalid()
  return url.href
}
