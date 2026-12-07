import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import CommunitySentRequest from './CommunitySentRequest.vue'

const meta = {
  title: 'Community/CommunitySentRequest',
  component: CommunitySentRequest,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=396-1828' },
  },
  globals: { backgrounds: { value: 'surface' } },
  args: { name: 'Nela Březová', handle: '@nelabrezova', onCancel: fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof CommunitySentRequest>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const card = canvas.getByRole('article', { name: 'Odeslaná žádost: Nela Březová' })
    await expect(getComputedStyle(card).backgroundColor).toBe('rgb(255, 255, 255)')
    await expect(card.getBoundingClientRect().height).toBe(126)
    await expect(canvas.getByText('@nelabrezova')).toBeInTheDocument()

    const status = canvas.getByText('Čeká na přijetí')
    await expect(getComputedStyle(status).color).toBe('rgb(28, 63, 109)')
    await expect(status.getBoundingClientRect().left - card.getBoundingClientRect().left).toBe(14)

    const cancel = canvas.getByRole('button', { name: 'Zrušit žádost' })
    const style = getComputedStyle(cancel)
    await expect(style.backgroundColor).toBe('rgb(248, 249, 252)')
    await expect(style.borderColor).toBe('rgb(237, 240, 247)')
    await expect(style.color).toBe('rgb(20, 84, 169)')
    await expect(style.fontSize).toBe('16px')
    const rect = cancel.getBoundingClientRect()
    await expect(rect.width).toBe(144)
    await expect(rect.height).toBe(40)
    await expect(card.getBoundingClientRect().right - rect.right).toBe(14)

    await userEvent.click(cancel)
    await expect(args.onCancel).toHaveBeenCalledOnce()
  },
}

export const Busy: Story = {
  args: { busy: true },
  play: async ({ canvas, args }) => {
    const cancel = canvas.getByRole('button', { name: 'Zrušit žádost' })
    await expect(cancel).toBeDisabled()
    await expect(canvas.getByRole('article')).toHaveAttribute('aria-busy', 'true')
    cancel.click()
    await expect(args.onCancel).not.toHaveBeenCalled()
  },
}
