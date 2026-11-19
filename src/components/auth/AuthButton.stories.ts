import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import AuthButton from './AuthButton.vue'

const meta = {
  title: 'Auth/AuthButton',
  component: AuthButton,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=170-1901' },
  },
  argTypes: {
    variant: { control: 'inline-radio', options: ['primary', 'secondary', 'text'] },
  },
  args: { label: 'Pokračovat', onClick: fn() },
  decorators: [() => ({ template: '<div style="width: 329px"><story /></div>' })],
} satisfies Meta<typeof AuthButton>

export default meta
type Story = StoryObj<typeof meta>

export const Primary: Story = {
  args: { variant: 'primary' },
  play: async ({ canvas, userEvent, args }) => {
    const button = canvas.getByRole('button', { name: 'Pokračovat' })
    await expect(button).toHaveClass('auth-button--primary')
    await expect(getComputedStyle(button).backgroundColor).toBe('rgb(1, 103, 238)')
    await expect(getComputedStyle(button).borderRadius).toBe('8px')
    await expect(button.getBoundingClientRect().height).toBe(48)
    await userEvent.click(button)
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
}

export const Secondary: Story = {
  args: { variant: 'secondary' },
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: 'Pokračovat' })
    await expect(button.querySelector('[data-icon="google"]')).toBeInTheDocument()
    await expect(getComputedStyle(button).color).toBe('rgb(28, 63, 109)')
    await expect(getComputedStyle(button).backgroundColor).toBe('rgb(248, 249, 252)')
    await expect(getComputedStyle(button).borderRadius).toBe('8px')
  },
}

export const SecondaryApple: Story = {
  args: { variant: 'secondary', providerIcon: 'apple', label: 'Pokračovat přes Apple' },
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: 'Pokračovat přes Apple' })
    await expect(button.querySelector('[data-icon="apple"]')).toBeInTheDocument()
  },
}

export const Text: Story = {
  args: { variant: 'text' },
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: 'Pokračovat' })
    await expect(button.querySelector('.app-icon')).toBeNull()
    await expect(getComputedStyle(button).backgroundColor).toBe('rgba(0, 0, 0, 0)')
  },
}

export const Disabled: Story = {
  args: { variant: 'primary', disabled: true },
  play: async ({ canvas, args }) => {
    const button = canvas.getByRole('button', { name: 'Pokračovat' })
    await expect(button).toBeDisabled()
    button.click()
    await expect(args.onClick).not.toHaveBeenCalled()
  },
}
