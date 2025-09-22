if (typeof fetch === 'undefined') {
  console.warn('Null Drop SDK: fetch API not available. Please use a polyfill for older browsers.');
}

if (typeof FormData === 'undefined') {
  console.warn('Null Drop SDK: FormData not available. Please use a polyfill for older browsers.');
}