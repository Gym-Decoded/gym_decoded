import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import { ref } from 'vue'
import ShopSizePicker from './ShopSizePicker.vue'
import { SHOP_SIZES, type ShopSize } from './shop'

const BLACK_800 = 'rgb(26, 26, 26)'
const NEUTRAL_200 = 'rgb(237, 240, 247)'
const WHITE = 'rgb(255, 255, 255)'

const figmaUrl = (nodeId: string) =>
  `https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=${nodeId}`

const meta = {
  title: 'Shop/ShopSizePicker',
  component: ShopSizePicker,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: figmaUrl('302-69') },
  },
  argTypes: {
    modelValue: { control: 'inline-radio', options: SHOP_SIZES },
  },
  args: { 'onUpdate:modelValue': fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof ShopSizePicker>

export default meta
type Story = StoryObj<typeof meta>

const selectedPlay =
  (size: ShopSize): Story['play'] =>
  async ({ canvas, userEvent, args }) => {
    const group = canvas.getByRole('group', { name: 'Velikost' })
    await expect(group.getBoundingClientRect().width).toBe(361)
    const buttons = canvas.getAllByRole('button')
    await expect(buttons.map((button) => button.textContent?.trim())).toEqual(['S', 'M', 'L', 'XL'])
    for (const button of buttons) {
      const selected = button.textContent?.trim() === size
      await expect(button).toHaveAttribute('aria-pressed', String(selected))
      await expect(getComputedStyle(button).backgroundColor).toBe(selected ? BLACK_800 : NEUTRAL_200)
      await expect(getComputedStyle(button).color).toBe(selected ? WHITE : BLACK_800)
      const rect = button.getBoundingClientRect()
      await expect([rect.width, rect.height]).toEqual([82, 44])
    }
    // Buttons are spread over the full width: first at the left edge, last at the right edge.
    await expect(buttons[0].getBoundingClientRect().left).toBe(group.getBoundingClientRect().left)
    await expect(buttons[3].getBoundingClientRect().right).toBe(group.getBoundingClientRect().right)

    const other = buttons.find((button) => button.textContent?.trim() !== size)!
    await userEvent.click(other)
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith(other.textContent?.trim())
  }

export const S: Story = {
  name: 'Velikost=S',
  args: { modelValue: 'S' },
  parameters: { design: { type: 'figma', url: figmaUrl('302-70') } },
  play: selectedPlay('S'),
}

export const M: Story = {
  name: 'Velikost=M',
  args: { modelValue: 'M' },
  parameters: { design: { type: 'figma', url: figmaUrl('302-79') } },
  play: selectedPlay('M'),
}

export const L: Story = {
  name: 'Velikost=L',
  args: { modelValue: 'L' },
  parameters: { design: { type: 'figma', url: figmaUrl('302-88') } },
  play: selectedPlay('L'),
}

export const XL: Story = {
  name: 'Velikost=XL',
  args: { modelValue: 'XL' },
  parameters: { design: { type: 'figma', url: figmaUrl('302-97') } },
  play: selectedPlay('XL'),
}

export const SelectWithVModel: Story = {
  render: (args) => ({
    components: { ShopSizePicker },
    setup: () => ({ args, size: ref<ShopSize | null>(null) }),
    template: `
      <ShopSizePicker v-bind="args" v-model="size" />
      <output data-testid="size">{{ size ?? 'none' }}</output>`,
  }),
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByTestId('size')).toHaveTextContent('none')
    for (const button of canvas.getAllByRole('button')) {
      await expect(button).toHaveAttribute('aria-pressed', 'false')
    }
    await userEvent.click(canvas.getByRole('button', { name: 'L' }))
    await expect(canvas.getByTestId('size')).toHaveTextContent('L')
    await expect(canvas.getByRole('button', { name: 'L' })).toHaveAttribute('aria-pressed', 'true')

    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: 'XL' })).toHaveFocus()
    await userEvent.keyboard(' ')
    await expect(canvas.getByTestId('size')).toHaveTextContent('XL')
    await expect(canvas.getByRole('button', { name: 'L' })).toHaveAttribute('aria-pressed', 'false')
  },
}

export const LimitedSizes: Story = {
  args: { modelValue: 'M', sizes: ['S', 'M'] },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('button').map((button) => button.textContent?.trim())).toEqual(['S', 'M'])
  },
}
