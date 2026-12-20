import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { ThemeProvider } from '../../context/ThemeContext'
import ThemeToggle from './ThemeToggle'

function renderToggle() {
  return render(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>,
  )
}

describe('ThemeToggle', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
  })

  it('shows the current choice and switches to dark when clicked', async () => {
    renderToggle()
    const button = screen.getByRole('button', { name: /dark theme/i })
    expect(button).toHaveAttribute('aria-pressed', 'false')

    await userEvent.click(button)

    expect(button).toHaveAttribute('aria-pressed', 'true')
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
  })

  it('switches back to light', async () => {
    localStorage.setItem('elms-theme', 'dark')
    renderToggle()
    const button = screen.getByRole('button', { name: /dark theme/i })
    expect(button).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(button)

    expect(button).toHaveAttribute('aria-pressed', 'false')
    expect(document.documentElement).toHaveAttribute('data-theme', 'light')
  })
})