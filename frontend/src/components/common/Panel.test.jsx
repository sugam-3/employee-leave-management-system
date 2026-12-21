import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import Panel from './Panel'

describe('Panel', () => {
  it('shows its title, description, actions and content', () => {
    render(
      <Panel title="Personal" description="Basic details" actions={<button>Edit</button>}>
        <p>Body text</p>
      </Panel>,
    )
    expect(screen.getByRole('region', { name: 'Personal' })).toBeInTheDocument()
    expect(screen.getByText('Basic details')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument()
    expect(screen.getByText('Body text')).toBeInTheDocument()
  })

  it('works without a header', () => {
    render(
      <Panel>
        <p>Just content</p>
      </Panel>,
    )
    expect(screen.getByText('Just content')).toBeInTheDocument()
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
  })
})