// 现在打开的是不是孩子发给爸妈的链接。爸妈的手机上不出票、不存东西，也不教他们放到主屏幕
export const isParentLink = (hash = typeof location === 'undefined' ? '' : location.hash): boolean => /^#\/[pcs]\//.test(hash);
