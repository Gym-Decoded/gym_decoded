import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import CommunityScannerArea from './CommunityScannerArea.vue'

const meta = {
  title: 'Community/CommunityScannerArea',
  component: CommunityScannerArea,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=396-1824' },
  },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof CommunityScannerArea>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    const area = canvas.getByRole('region', { name: 'Skener QR kódu' })
    const style = getComputedStyle(area)
    await expect(style.backgroundColor).toBe('rgb(28, 63, 109)')
    await expect(style.borderRadius).toBe('16px')
    const rect = area.getBoundingClientRect()
    await expect(rect.width).toBe(361)
    await expect(rect.height).toBe(310)

    const guide = area.querySelector<HTMLElement>('[data-icon="scan-guide"]')!
    await expect(getComputedStyle(guide).backgroundColor).toBe('rgb(125, 181, 255)')
    const guideRect = guide.getBoundingClientRect()
    await expect(guideRect.width).toBe(202)
    await expect(guideRect.top - rect.top).toBe(54)
    await expect(guideRect.left - rect.left).toBeCloseTo(79.5, 0)
  },
}

/** A camera feed passed through the default slot sits below the scan guide. */
export const WithCameraFeed: Story = {
  render: () => ({
    components: { CommunityScannerArea },
    template: `
      <CommunityScannerArea>
        <div data-testid="feed" style="background: linear-gradient(135deg, #1a1a1a, #636979)" />
      </CommunityScannerArea>`,
  }),
  play: async ({ canvas }) => {
    const area = canvas.getByRole('region')
    const feed = canvas.getByTestId('feed')
    await expect(feed.getBoundingClientRect().height).toBe(310)
    const guide = area.querySelector<HTMLElement>('[data-icon="scan-guide"]')!
    const center = guide.getBoundingClientRect()
    await expect(document.elementFromPoint(center.left + 1, center.top + 1)).toBe(guide)
  },
}
