import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import SummaryList from './SummaryList'

describe('SummaryList', () => {
  it('shows each label with its value', () => {
    render(
      <SummaryList
        rows={[
          { label: 'Allocated', value: '20' },
          { label: 'Remaining after approving this request', value: '-1', strong: true, danger: true },
        ]}
      />,
    )
    expect(screen.getByText('Allocated')).toBeInTheDocument()
    expect(screen.getByText('20')).toBeInTheDocument()
    expect(screen.getByText('-1')).toBeInTheDocument()
  })
})