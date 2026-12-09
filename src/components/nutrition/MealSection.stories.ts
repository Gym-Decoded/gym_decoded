import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import { ref } from 'vue'
import MealSection from './MealSection.vue'

const meta = {
  title: 'Nutrition/MealSection',
  component: MealSection,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=33-467' },
  },
  argTypes: {
    meal: { control: 'inline-radio', options: ['breakfast', 'lunch', 'dinner', 'snack'] },
  },
  args: { onAdd: fn(), onDelete: fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof MealSection>

export default meta
type Story = StoryObj<typeof meta>

const breakfastItems = [
  { id: 'ovesna-kase', name: 'Ovesná kaše', portion: '1 porce · 250 g', kcal: 320 },
  { id: 'banan', name: 'Banán', portion: '1 kus · 120 g', kcal: 107 },
]

export const Breakfast: Story = {
  name: 'Snídaně',
  args: { meal: 'breakfast', items: breakfastItems },
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const section = canvas.getByRole('region', { name: 'Snídaně' })
    await expect(getComputedStyle(section).backgroundColor).toBe('rgb(255, 255, 255)')
    await expect(section.querySelector('[data-icon="breakfast-inactive"]')).toBeInTheDocument()
    await expect(canvas.getByText('427 kcal')).toBeInTheDocument()
    await expect(canvas.getByRole('button', { name: /^Ovesná kaše/ })).toBeInTheDocument()
    await expect(canvas.getByRole('button', { name: /^Banán/ })).toBeInTheDocument()
    await expect(canvas.queryByText('Co si dáš ke snídani?')).toBeNull()
    await expect(canvasElement.querySelectorAll('.food-item-row')).toHaveLength(2)
    const add = canvas.getByRole('button', { name: 'Přidat jídlo: Snídaně' })
    await expect(add).toHaveTextContent('+ Přidat jídlo')
    await expect(getComputedStyle(add).color).toBe('rgb(20, 84, 169)')
    await expect(getComputedStyle(add).backgroundColor).toBe('rgb(230, 240, 255)')
    await expect(getComputedStyle(add).borderRadius).toBe('999px')
    await userEvent.click(add)
    await expect(args.onAdd).toHaveBeenCalledWith('breakfast')
  },
}

export const Lunch: Story = {
  name: 'Oběd',
  args: {
    meal: 'lunch',
    items: [{ id: 'kureci-prsa', name: 'Kuřecí prsa s rýží', portion: '1 porce · 350 g', kcal: 548 }],
  },
  play: async ({ canvas }) => {
    const section = canvas.getByRole('region', { name: 'Oběd' })
    await expect(section.querySelector('[data-icon="burger-inactive"]')).toBeInTheDocument()
    await expect(canvas.getAllByText('548 kcal')).toHaveLength(2)
    await expect(canvas.getByText('Kuřecí prsa s rýží')).toBeInTheDocument()
  },
}

export const Dinner: Story = {
  name: 'Večeře',
  args: { meal: 'dinner', items: [] },
  play: async ({ canvas, args }) => {
    const section = canvas.getByRole('region', { name: 'Večeře' })
    await expect(section.querySelector('[data-icon="turkey-inactive"]')).toBeInTheDocument()
    await expect(canvas.getByText('0 kcal')).toBeInTheDocument()
    const hint = canvas.getByText('Co si dáš k večeři?')
    await expect(getComputedStyle(hint).color).toBe('rgb(118, 129, 152)')
    canvas.getByRole('button', { name: 'Přidat jídlo: Večeře' }).click()
    await expect(args.onAdd).toHaveBeenCalledWith('dinner')
  },
}

export const Snacks: Story = {
  name: 'Svačiny',
  args: { meal: 'snack', items: [] },
  play: async ({ canvas }) => {
    const section = canvas.getByRole('region', { name: 'Svačiny' })
    await expect(section.querySelector('[data-icon="snack-inactive"]')).toBeInTheDocument()
    await expect(canvas.getByText('Co si dáš ke svačině?')).toBeInTheDocument()
    await expect(canvas.getByText('0 kcal')).toBeInTheDocument()
  },
}

export const DinnerLogged: Story = {
  name: 'Večeře zapsáno',
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=35-561' },
  },
  args: {
    meal: 'dinner',
    items: [{ id: 'recky-jogurt', name: 'Řecký jogurt', portion: '1 porce · 150 g', kcal: 146 }],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('region', { name: 'Večeře' })).toBeInTheDocument()
    await expect(canvas.getAllByText('146 kcal')).toHaveLength(2)
    await expect(canvas.getByText('Řecký jogurt')).toBeInTheDocument()
    await expect(canvas.queryByText('Co si dáš k večeři?')).toBeNull()
  },
}

export const DeleteItem: Story = {
  args: { meal: 'breakfast', items: breakfastItems },
  // The parent removes deleted items, as the diary does once the deletion is pending.
  render: (args) => ({
    components: { MealSection },
    setup() {
      const items = ref([...args.items])
      const remove = (item: (typeof breakfastItems)[number]) => {
        items.value = items.value.filter((i) => i.id !== item.id)
      }
      return { args, items, remove }
    },
    template: '<MealSection v-bind="args" :items="items" @delete="remove" />',
  }),
  play: async ({ canvas, userEvent, args }) => {
    const oats = canvas.getByRole('button', { name: /^Ovesná kaše/ })
    const banana = canvas.getByRole('button', { name: /^Banán/ })
    await userEvent.click(oats)
    await expect(canvas.getByRole('button', { name: 'Smazat Ovesná kaše' })).toBeInTheDocument()
    await userEvent.click(banana)
    await expect(canvas.queryByRole('button', { name: 'Smazat Ovesná kaše' })).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: 'Smazat Banán' }))
    await expect(args.onDelete).toHaveBeenCalledWith(breakfastItems[1])
    await expect(canvas.getByText('320 kcal', { selector: '.meal-section__total' })).toBeInTheDocument()
    await userEvent.click(canvas.getByRole('button', { name: /^Ovesná kaše/ }))
    await userEvent.click(canvas.getByRole('button', { name: 'Smazat Ovesná kaše' }))
    await expect(canvas.getByText('0 kcal')).toBeInTheDocument()
    await expect(canvas.getByText('Co si dáš ke snídani?')).toBeInTheDocument()
  },
}
