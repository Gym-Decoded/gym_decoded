import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import SettingsNavigationRow from './SettingsNavigationRow.vue'

const meta = {
  title: 'Settings/SettingsNavigationRow',
  component: SettingsNavigationRow,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=234-2756' },
  },
  globals: { backgrounds: { value: 'surface' } },
  args: { title: 'Osobní údaje', subtitle: 'Jméno, věk a země', onClick: fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof SettingsNavigationRow>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const row = canvas.getByRole('button', { name: /Osobní údaje/ })
    await expect(row).toHaveTextContent('Jméno, věk a země')
    await expect(getComputedStyle(row).backgroundColor).toBe('rgb(255, 255, 255)')
    await expect(row.getBoundingClientRect().height).toBe(60)
    await expect(getComputedStyle(canvas.getByText('Osobní údaje')).color).toBe('rgb(28, 63, 109)')
    const chevron = row.querySelector<HTMLElement>('[data-icon="arrow-sm"]')!
    await expect(getComputedStyle(chevron).transform).not.toBe('none')
    await expect(chevron.getBoundingClientRect().height).toBeCloseTo(14, 0)
    await userEvent.click(row)
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
}

export const CustomContent: Story = {
  args: { title: 'Cíle a makra', subtitle: 'Kalorie, bílkoviny, sacharidy a tuky' },
  play: async ({ canvas, userEvent, args }) => {
    const row = canvas.getByRole('button', { name: /Cíle a makra/ })
    await expect(row).toHaveTextContent('Kalorie, bílkoviny, sacharidy a tuky')
    row.focus()
    await userEvent.keyboard('{Enter}')
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
}
