import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn } from 'storybook/test'
import FoodItemRow from './FoodItemRow.vue'

const meta = {
  title: 'Nutrition/FoodItemRow',
  component: FoodItemRow,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=33-426' },
  },
  argTypes: {
    state: { control: 'inline-radio', options: ['default', 'swipe', 'deleted'] },
  },
  args: {
    foodName: 'Ovesná kaše',
    portion: '1 porce · 250 g',
    kcal: 320,
    onDelete: fn(),
    'onUpdate:state': fn(),
  },
  decorators: [() => ({ template: '<div style="width: 329px"><story /></div>' })],
} satisfies Meta<typeof FoodItemRow>

export default meta
type Story = StoryObj<typeof meta>

const withVModel: Story['render'] = (args) => ({
  components: { FoodItemRow },
  setup() {
    const state = ref(args.state ?? 'default')
    return { args, state }
  },
  template: '<FoodItemRow v-bind="args" v-model:state="state" /><output data-testid="state">{{ state }}</output>',
})

export const Default: Story = {
  args: { state: 'default' },
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const row = canvas.getByRole('button', { name: /^Ovesná kaše/ })
    await expect(row).toHaveAttribute('aria-expanded', 'false')
    await expect(canvas.getByText('1 porce · 250 g')).toBeInTheDocument()
    await expect(canvas.getByText('320 kcal')).toBeInTheDocument()
    await expect(canvas.queryByRole('button', { name: /Smazat/ })).toBeNull()
    const root = canvasElement.querySelector('.food-item-row')!
    await expect(getComputedStyle(root).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    await expect(getComputedStyle(canvas.getByText('1 porce · 250 g')).color).toBe('rgb(118, 129, 152)')
    await userEvent.click(row)
    await expect(args['onUpdate:state']).toHaveBeenCalledWith('swipe')
  },
}

export const Swipe: Story = {
  args: { state: 'swipe' },
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    await expect(canvas.getByRole('button', { name: /^Ovesná kaše/ })).toHaveAttribute('aria-expanded', 'true')
    const remove = canvas.getByRole('button', { name: 'Smazat Ovesná kaše' })
    await expect(remove).toHaveTextContent('Smazat')
    await expect(getComputedStyle(remove).backgroundColor).toBe('rgb(230, 45, 45)')
    await expect(getComputedStyle(remove).borderRadius).toBe('8px')
    await expect(getComputedStyle(canvasElement.querySelector('.food-item-row')!).backgroundColor).toBe(
      'rgb(237, 240, 247)',
    )
    await userEvent.click(remove)
    await expect(args.onDelete).toHaveBeenCalledOnce()
    await expect(args['onUpdate:state']).toHaveBeenCalledWith('deleted')
  },
}

export const Deleted: Story = {
  args: { state: 'deleted' },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.queryByRole('button')).toBeNull()
    await expect(canvas.queryByText('Ovesná kaše')).toBeNull()
    const placeholder = canvasElement.querySelector<HTMLElement>('.food-item-row--deleted')!
    await expect(placeholder.getBoundingClientRect().height).toBe(24)
  },
}

export const RevealAndDelete: Story = {
  args: { state: 'default' },
  render: withVModel,
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: /^Ovesná kaše/ }))
    await expect(canvas.getByTestId('state')).toHaveTextContent('swipe')
    await userEvent.click(canvas.getByRole('button', { name: /^Ovesná kaše/ }))
    await expect(canvas.getByTestId('state')).toHaveTextContent('default')
    await expect(canvas.queryByRole('button', { name: /Smazat/ })).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: /^Ovesná kaše/ }))
    await userEvent.click(canvas.getByRole('button', { name: 'Smazat Ovesná kaše' }))
    await expect(args.onDelete).toHaveBeenCalledOnce()
    await expect(canvas.getByTestId('state')).toHaveTextContent('deleted')
    await expect(canvas.queryByText('Ovesná kaše')).toBeNull()
  },
}

export const KeyboardEscapeCloses: Story = {
  args: { state: 'default' },
  render: withVModel,
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab()
    const row = canvas.getByRole('button', { name: /^Ovesná kaše/ })
    await expect(row).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(row).toHaveAttribute('aria-expanded', 'true')
    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: 'Smazat Ovesná kaše' })).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    await expect(canvas.getByTestId('state')).toHaveTextContent('default')
    await expect(canvas.queryByRole('button', { name: /Smazat/ })).toBeNull()
  },
}

export const SwipeGesture: Story = {
  args: { state: 'default' },
  render: withVModel,
  play: async ({ canvas, canvasElement }) => {
    const root = canvasElement.querySelector('.food-item-row')!
    const swipe = async (from: number, to: number) => {
      root.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: from }))
      root.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: to }))
    }
    await swipe(250, 150)
    await expect(canvas.getByTestId('state')).toHaveTextContent('swipe')
    await expect(canvas.getByRole('button', { name: 'Smazat Ovesná kaše' })).toBeVisible()
    await swipe(150, 260)
    await expect(canvas.getByTestId('state')).toHaveTextContent('default')
  },
}
