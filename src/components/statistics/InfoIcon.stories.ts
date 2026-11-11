import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import infoRingUrl from '../../assets/statistics/info-ring.svg'
import InfoIcon from './InfoIcon.vue'

const meta = {
  title: 'Statistics/InfoIcon',
  component: InfoIcon,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=122-378' },
  },
} satisfies Meta<typeof InfoIcon>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const icon = canvasElement.querySelector('.info-icon') as HTMLElement
    await expect(icon).toHaveAttribute('aria-hidden', 'true')
    await expect(icon.getBoundingClientRect().width).toBe(20)
    await expect(icon.getBoundingClientRect().height).toBe(20)

    const ring = icon.querySelector('img') as HTMLImageElement
    await expect(ring.getAttribute('src')).toBe(infoRingUrl)
    await expect(ring.getBoundingClientRect().width).toBe(18)

    const glyph = icon.querySelector('.info-icon__glyph') as HTMLElement
    await expect(glyph).toHaveTextContent('i')
    await expect(getComputedStyle(glyph).color).toBe('rgb(25, 74, 138)')
    await expect(getComputedStyle(glyph).fontWeight).toBe('600')
  },
}

export const Labelled: Story = {
  args: { label: 'Vstupní údaje výpočtu e1RM' },
  play: async ({ canvas }) => {
    const icon = canvas.getByRole('img', { name: 'Vstupní údaje výpočtu e1RM' })
    await expect(icon).not.toHaveAttribute('aria-hidden')
  },
}
