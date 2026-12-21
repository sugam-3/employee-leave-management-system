export default function AuthHeading({ title, description }) {
  return (
    <div className="mb-6">
      <h1 className="text-[1.5rem] font-semibold leading-tight text-fg">{title}</h1>
      {description && <p className="mt-1.5 text-sm text-fg-2">{description}</p>}
    </div>
  )
}