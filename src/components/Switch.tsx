export function Switch({ on }: { on: boolean }) {
  return <span className={'switch' + (on ? ' is-on' : '')} aria-hidden="true"><i /></span>;
}
