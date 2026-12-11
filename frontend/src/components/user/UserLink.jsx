// Inline clickable name that opens the user preview modal.
// Without a username (unknown/inactive author) it renders plain text.
import { openUserPreview } from '../../store/userPreviewStore'

function UserLink({ username, children, showUnderline = true, className = '' }) {
  if (!username) return <span className={className}>{children}</span>

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        openUserPreview(username)
      }}
      className={`font-semibold transition-colors ${
        showUnderline
          ? 'underline decoration-dotted underline-offset-2'
          : 'no-underline hover:underline decoration-brand-500/70 underline-offset-4'
      } hover:text-brand-600 dark:hover:text-brand-400 cursor-pointer ${className}`}
    >
      {children}
    </button>
  )
}

export default UserLink
