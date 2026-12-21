import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import DetailList from './DetailList'

describe('DetailList', () => {
  it('shows each label with its value', () => {
    render(<DetailList items={[{ label: 'Department', value: 'Finance' }]} />)
    expect(screen.getByText('Department')).toBeInTheDocument()
    expect(screen.getByText('Finance')).toBeInTheDocument()
  })

  it('shows a dash for missing values but keeps a real zero', () => {
    render(
      <DetailList
        items={[
          { label: 'Phone', value: '' },
          { label: 'Manager', value: null },
          { label: 'Used days', value: 0 },
        ]}
      />,
    )
    expect(screen.getAllByText('—')).toHaveLength(2)
    expect(screen.getByText('0')).toBeInTheDocument()
  })
})