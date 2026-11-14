/**
 * SMIL animations added after the page loaded would otherwise count from the
 * start of the document and already be over by the time they appear. Passing
 * this as the `ref` of an `<animateMotion begin="indefinite">` starts it now.
 */
export const startMotion = (el: SVGElement | null) => {
  (el as unknown as SVGAnimationElement | null)?.beginElement?.();
};
