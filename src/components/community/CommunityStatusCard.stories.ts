import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import CommunityStatusCard from './CommunityStatusCard.vue'

const meta = {
  title: 'Community/CommunityStatusCard',
  component: CommunityStatusCard,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=396-1780' },
  },
  globals: { backgrounds: { value: 'surface' } },
  argTypes: { type: { control: 'inline-radio', options: ['info', 'confirmation'] } },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof CommunityStatusCard>

export default meta
type Story = StoryObj<typeof meta>

/** Typ=Info */
export const Info: Story = {
  args: { type: 'info' },
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=396-1781' },
  },
  play: async ({ canvas, canvasElement }) => {
    const card = canvas.getByRole('status')
    await expect(getComputedStyle(card).backgroundColor).toBe('rgb(255, 255, 255)')
    // Figma rounds each 1.2 line height to whole pixels.
    await expect(Math.abs(card.getBoundingClientRect().height - 161)).toBeLessThan(1)
    const title = canvas.getByRole('heading', { name: 'Nikoho jsme nenašli' })
    await expect(getComputedStyle(title).fontSize).toBe('16px')
    await expect(getComputedStyle(title).color).toBe('rgb(28, 63, 109)')
    const description = canvas.getByText(/Zkontroluj uživatelské jméno/)
    await expect(getComputedStyle(description).color).toBe('rgb(99, 105, 121)')

    const badge = canvasElement.querySelector<HTMLElement>('.community-status-card__badge')!
    await expect(getComputedStyle(badge).backgroundColor).toBe('rgb(189, 217, 255)')
    await expect(badge.getBoundingClientRect().width).toBe(52)
    await expect(badge.querySelector('[data-icon="search-24"]')).toBeInTheDocument()
  },
}

/** Typ=Potvrzení */
export const Confirmation: Story = {
  args: { type: 'confirmation' },
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=396-1787' },
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(Math.abs(canvas.getByRole('status').getBoundingClientRect().height - 147)).toBeLessThan(1)
    const title = canvas.getByRole('heading', { name: 'Nele jsme poslali žádost.' })
    await expect(getComputedStyle(title).fontSize).toBe('18px')
    await expect(canvas.getByText('Až ji přijme, objeví se ve tvém seznamu přátel.')).toBeInTheDocument()
    await expect(canvasElement.querySelector('[data-icon="check-thin"]')).toBeInTheDocument()
  },
}

export const CustomText: Story = {
  args: { type: 'confirmation', title: 'Tereze jsme poslali žádost.', description: 'Dáme ti vědět, až ji přijme.' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { name: 'Tereze jsme poslali žádost.' })).toBeInTheDocument()
    await expect(canvas.getByText('Dáme ti vědět, až ji přijme.')).toBeInTheDocument()
  },
}
