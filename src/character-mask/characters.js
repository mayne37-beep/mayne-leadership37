export const characterMasks = Object.freeze({
  '': 'Off',
  morgan: 'Morgan · Supervisor',
  riley: 'Riley · Team Member',
  jordan: 'Jordan · Customer',
});

export const characterMaskId = id => typeof id === 'string' && Object.hasOwn(characterMasks, id) ? id : '';
