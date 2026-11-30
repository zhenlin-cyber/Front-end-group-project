import { Link } from 'react-router-dom'

// <Button variant="primary" onClick={...}>Going</Button>
// <Button to="/login">Sign in</Button>          ← renders a router Link
// <Button loading={saving}>Save</Button>        ← spinner, disabled, aria-busy
// variant: "primary" (black fill) | "secondary" (black outline, default)
// size:    "md" (default) | "lg" (landing page calls to action)
//
// Every button in the app gets the same feedback from ui.css: a lift on hover,
// a press-down on click, a focus ring for keyboards, and a smooth fill change
// when `aria-pressed` toggles (RSVP buttons, filter chips).
export default function Button({
  variant = 'secondary',
  size = 'md',
  loading = false,
  to,
  className = '',
  type = 'button',
  disabled,
  children,
  ...props
}) {
  const classes = [
    'ui-button',
    `ui-button--${variant}`,
    size !== 'md' && `ui-button--${size}`,
    loading && 'ui-button--loading',
    className,
  ].filter(Boolean).join(' ')

  const content = (
    <>
      {loading && <span className="ui-button__spinner" aria-hidden="true" />}
      <span className="ui-button__label">{children}</span>
    </>
  )

  if (to) {
    return (
      <Link
        to={to}
        className={classes}
        aria-disabled={disabled || undefined}
        {...props}
        // A link can't be truly disabled, so ignore clicks while it "is".
        onClick={disabled ? (e) => e.preventDefault() : props.onClick}
      >
        {content}
      </Link>
    )
  }
  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {content}
    </button>
  )
}

// Row of buttons, 16px apart. `fill` makes them share the row's width.
export function ButtonGroup({ fill = false, className = '', ...props }) {
  return (
    <div className={`ui-button-group ${fill ? 'ui-button-group--fill' : ''} ${className}`.trim()} {...props} />
  )
}
