import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor } from 'storybook/test'
import OnboardingPhoto from './OnboardingPhoto.vue'

const meta = {
  title: 'Onboarding/OnboardingPhoto',
  component: OnboardingPhoto,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=177-2235' },
  },
  argTypes: {
    photo: { control: 'inline-radio', options: ['gym', 'food', 'runner'] },
  },
  args: { photo: 'gym' },
  decorators: [() => ({ template: '<div style="width: 393px"><story /></div>' })],
} satisfies Meta<typeof OnboardingPhoto>

export default meta
type Story = StoryObj<typeof meta>

const expectLoaded = async (img: HTMLImageElement) => {
  await waitFor(() => expect(img.complete && img.naturalWidth > 0).toBe(true), { timeout: 5000 })
}

export const Gym: Story = {
  args: { photo: 'gym' },
  play: async ({ canvas }) => {
    const img = canvas.getByRole<HTMLImageElement>('img', { name: /posilovně/ })
    await expect(img.getAttribute('src')).toMatch(/photo-gym/)
    await expectLoaded(img)
    await expect(img.naturalWidth / img.naturalHeight).toBeCloseTo(1820 / 3236, 1)
    await expect(getComputedStyle(img).objectFit).toBe('cover')
  },
}

export const Food: Story = {
  args: { photo: 'food' },
  play: async ({ canvas }) => {
    const img = canvas.getByRole<HTMLImageElement>('img', { name: /jídlem/ })
    await expect(img.getAttribute('src')).toMatch(/photo-food/)
    await expectLoaded(img)
    await expect(img.naturalWidth / img.naturalHeight).toBeCloseTo(1820 / 2730, 1)
  },
}

export const Runner: Story = {
  args: { photo: 'runner' },
  play: async ({ canvas }) => {
    const img = canvas.getByRole<HTMLImageElement>('img', { name: /Běžec/ })
    await expect(img.getAttribute('src')).toMatch(/photo-runner/)
    await expectLoaded(img)
  },
}

export const CoverInFixedFrame: Story = {
  args: { photo: 'runner' },
  decorators: [() => ({ template: '<div style="width: 393px; height: 240px; border-radius: 16px; overflow: hidden"><story /></div>' })],
  play: async ({ canvas }) => {
    const img = canvas.getByRole<HTMLImageElement>('img')
    await expectLoaded(img)
    const rect = img.getBoundingClientRect()
    await expect(rect.width).toBe(393)
    await expect(rect.height).toBe(240)
    await expect(getComputedStyle(img).objectFit).toBe('cover')
  },
}

export const Decorative: Story = {
  args: { photo: 'food', alt: '' },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.queryByRole('img')).toBeNull()
    const img = canvasElement.querySelector('img')!
    await expect(img).toHaveAttribute('alt', '')
    await expect(img).toHaveAttribute('data-photo', 'food')
  },
}
