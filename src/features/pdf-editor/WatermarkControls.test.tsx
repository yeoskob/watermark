import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import type { WatermarkConfig } from './editorReducer'
import { WatermarkControls } from './WatermarkControls'

const watermark: WatermarkConfig = {
  enabled: true,
  type: 'text',
  text: 'CONFIDENTIAL',
  fontSize: 48,
  color: '#ff0000',
  opacity: 0.3,
  rotation: 45,
  layout: 'diagonal',
  imageFile: null,
  imageScale: 0.4,
}

describe('WatermarkControls', () => {
  it('reports precise configuration changes through its typed callback', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()

    function TestHarness() {
      const [draft, setDraft] = useState(watermark)
      return (
        <WatermarkControls
          watermark={draft}
          onChange={(changes) => {
            onChange(changes)
            setDraft((current) => ({ ...current, ...changes }))
          }}
        />
      )
    }

    render(<TestHarness />)

    await user.clear(screen.getByLabelText('Text'))
    expect(screen.getByLabelText('Text')).toHaveValue('')
    await user.type(screen.getByLabelText('Text'), 'INTERNAL')
    await user.click(screen.getByRole('button', { name: 'Image' }))
    await user.click(screen.getByRole('checkbox'))

    expect(onChange).toHaveBeenCalledWith({ text: '' })
    expect(onChange).toHaveBeenCalledWith({ text: 'INTERNAL' })
    expect(onChange).toHaveBeenCalledWith({ type: 'image' })
    expect(onChange).toHaveBeenCalledWith({ enabled: false })
  })
})
