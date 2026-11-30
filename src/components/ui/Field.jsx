// Label + form control + optional hint or error.
//   <Field label="Title" htmlFor="title" error={errors.title}>
//     <Input id="title" … />
//   </Field>
// `hintAbove` puts the hint between the label and the control (errors still
// go underneath, replacing nothing).
export default function Field({ label, htmlFor, hint, hintAbove = false, error, className = '', children }) {
  const messageId = htmlFor ? `${htmlFor}-message` : undefined
  const hintId = htmlFor ? `${htmlFor}-hint` : undefined
  return (
    <div className={`ui-field ${className}`.trim()}>
      <label htmlFor={htmlFor} className="ui-label">{label}</label>
      {hintAbove && hint && <p id={hintId} className="ui-field__hint">{hint}</p>}
      {children}
      {error ? (
        <p id={messageId} className="ui-field__message ui-field__message--error" role="alert">{error}</p>
      ) : (
        !hintAbove && hint && <p id={messageId} className="ui-field__message">{hint}</p>
      )}
    </div>
  )
}
