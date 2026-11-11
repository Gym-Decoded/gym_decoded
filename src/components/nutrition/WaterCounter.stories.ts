import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn } from 'storybook/test'
import WaterCounter from './WaterCounter.vue'

const meta = {
  title: 'Nutrition/WaterCounter',
  component: WaterCounter,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=33-412' },
  },
  args: { goalMl: 2000, glassMl: 250, onAdd: fn(), 'onUpdate:amountMl': fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof WaterCounter>

export default meta
type Story = StoryObj<typeof meta>

const drops = (root: HTMLElement) => ({
  filled: root.querySelectorAll('.water-counter__drop--filled').length,
  empty: root.querySelectorAll('.water-counter__drop--empty').length,
})

export const Amount1250: Story = {
  args: { amountMl: 1250 },
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    await expect(canvas.getByRole('heading', { name: 'Pitný režim' })).toBeInTheDocument()
    await expect(canvas.getByText('1.25 / 2 l')).toBeInTheDocument()
    await expect(canvas.getByText('1 kapka = 250 ml')).toBeInTheDocument()
    await expect(drops(canvasElement)).toEqual({ filled: 5, empty: 3 })
    await expect(canvas.getByRole('img', { name: '5 z 8 sklenic' })).toBeInTheDocument()
    const empty = canvasElement.querySelector('.water-counter__drop--empty')!
    await expect(getComputedStyle(empty).opacity).toBe('0.28')
    await expect(getComputedStyle(empty).backgroundColor).toBe('rgb(1, 103, 238)')
    const add = canvas.getByRole('button', { name: 'Přidat 250 ml' })
    await expect(add).toHaveTextContent('+ 250 ml')
    await expect(getComputedStyle(add).backgroundColor).toBe('rgb(1, 103, 238)')
    await expect(getComputedStyle(canvas.getByRole('region', { name: 'Pitný režim' })).backgroundColor).toBe('rgb(248, 249, 252)')
    await userEvent.click(add)
    await expect(args.onAdd).toHaveBeenCalledWith(250)
    await expect(args['onUpdate:amountMl']).toHaveBeenCalledWith(1500)
  },
}

export const Amount1500: Story = {
  args: { amountMl: 1500 },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('1.5 / 2 l')).toBeInTheDocument()
    await expect(drops(canvasElement)).toEqual({ filled: 6, empty: 2 })
    await expect(canvas.getByRole('button', { name: 'Přidat 250 ml' })).toBeInTheDocument()
  },
}

export const Amount1750: Story = {
  args: { amountMl: 1750 },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('1.75 / 2 l')).toBeInTheDocument()
    await expect(drops(canvasElement)).toEqual({ filled: 7, empty: 1 })
    await expect(canvas.queryByText('Cíl splněn')).toBeNull()
  },
}

export const Amount2000: Story = {
  args: { amountMl: 2000 },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('2 / 2 l')).toBeInTheDocument()
    await expect(drops(canvasElement)).toEqual({ filled: 8, empty: 0 })
    await expect(canvas.queryByRole('button')).toBeNull()
    const done = canvas.getByRole('status')
    await expect(done).toHaveTextContent('Cíl splněn')
    await expect(getComputedStyle(done).color).toBe('rgb(255, 255, 255)')
  },
}

export const AddUntilGoal: Story = {
  args: { amountMl: 1250 },
  render: (args) => ({
    components: { WaterCounter },
    setup() {
      const amount = ref(args.amountMl ?? 0)
      return { args, amount }
    },
    template: '<WaterCounter v-bind="args" v-model:amount-ml="amount" />',
  }),
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const add = canvas.getByRole('button', { name: 'Přidat 250 ml' })
    await userEvent.click(add)
    await expect(canvas.getByText('1.5 / 2 l')).toBeInTheDocument()
    await userEvent.click(add)
    await expect(canvas.getByText('1.75 / 2 l')).toBeInTheDocument()
    await userEvent.click(add)
    await expect(canvas.getByText('2 / 2 l')).toBeInTheDocument()
    await expect(args.onAdd).toHaveBeenCalledTimes(3)
    await expect(args['onUpdate:amountMl']).toHaveBeenLastCalledWith(2000)
    await expect(drops(canvasElement)).toEqual({ filled: 8, empty: 0 })
    await expect(canvas.queryByRole('button', { name: 'Přidat 250 ml' })).toBeNull()
    await expect(canvas.getByRole('status')).toHaveTextContent('Cíl splněn')
  },
}

export const CustomGlass: Story = {
  args: { amountMl: 1000, goalMl: 3000, glassMl: 500 },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('1 / 3 l')).toBeInTheDocument()
    await expect(canvas.getByText('1 kapka = 500 ml')).toBeInTheDocument()
    await expect(drops(canvasElement)).toEqual({ filled: 2, empty: 4 })
    await expect(canvas.getByRole('button', { name: 'Přidat 500 ml' })).toBeInTheDocument()
  },
}
