import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn, within } from 'storybook/test'
import { ref } from 'vue'
import FoodAndDrinkSelector from './FoodAndDrinkSelector.vue'
import type { FoodSelectorType } from './logging'

const meta = {
  title: 'Logging/FoodAndDrinkSelector',
  component: FoodAndDrinkSelector,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=34-266' },
  },
  argTypes: {
    type: { control: 'inline-radio', options: ['food', 'drink'] },
  },
  args: {
    onBack: fn(),
    onCompose: fn(),
    onMoreMethods: fn(),
    onSubmit: fn(),
    'onUpdate:type': fn(),
    'onUpdate:search': fn(),
    'onUpdate:selected': fn(),
    'onUpdate:portions': fn(),
  },
  decorators: [() => ({ template: '<div style="width: 393px; height: 852px"><story /></div>' })],
} satisfies Meta<typeof FoodAndDrinkSelector>

export default meta
type Story = StoryObj<typeof meta>

export const Jidlo: Story = {
  name: 'Type=Jídlo',
  args: { type: 'food', selected: ['greek-yogurt'], portions: 1, search: '' },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('heading', { name: 'Přidat do deníku' })).toBeVisible()
    await expect(canvas.getByText('Vyber část dne')).toBeVisible()
    await expect(canvas.getByText('Dnes, 7. 11.')).toBeVisible()

    const foodTab = canvas.getByRole('tab', { name: 'Jídlo' })
    await expect(foodTab).toHaveAttribute('aria-selected', 'true')
    await expect(getComputedStyle(foodTab).backgroundColor).toBe('rgb(1, 103, 238)')
    await expect(getComputedStyle(foodTab).borderRadius).toBe('8px')
    await expect(getComputedStyle(canvas.getByRole('button', { name: 'Zapsat vybrané' })).borderRadius).toBe('8px')
    await expect(getComputedStyle(canvas.getByRole('button', { name: 'Zpět' })).borderRadius).toBe('16px')
    await expect(canvas.getByRole('tab', { name: 'Pití' })).toHaveAttribute('aria-selected', 'false')
    await expect(canvas.getByRole('searchbox')).toHaveAttribute('placeholder', 'Hledat potravinu…')
    await expect(canvas.getByRole('heading', { name: 'Moje jídla' })).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Sestavit vlastní jídlo' }))
    await expect(args.onCompose).toHaveBeenCalledOnce()
    await userEvent.click(canvas.getByRole('button', { name: 'Další způsoby zápisu' }))
    await expect(args.onMoreMethods).toHaveBeenCalledOnce()

    const list = within(canvas.getByText('Často zapisované').nextElementSibling as HTMLElement)
    const rows = list.getAllByRole('button')
    await expect(rows).toHaveLength(4)
    await expect(rows[0]).toHaveAccessibleName(/Řecký jogurt/)
    await expect(rows[0]).toHaveAttribute('aria-pressed', 'true')
    await expect(rows[3]).toHaveAccessibleName(/Jablko/)
    await expect(within(rows[3]).getByText('1 kus · 150 g · 78 kcal')).toBeVisible()
    await expect(canvas.getByText('1 porce · 150 g')).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Ubrat porci' })).toBeDisabled()
    await expect(canvas.getByText('Energetické hodnoty jsou ukázkové.')).toBeVisible()

    await userEvent.click(canvas.getByRole('tab', { name: 'Pití' }))
    await expect(args['onUpdate:type']).toHaveBeenCalledWith('drink')
    await userEvent.click(rows[1])
    await expect(args['onUpdate:selected']).toHaveBeenCalledWith(['greek-yogurt', 'wholegrain-bread'])
    await userEvent.click(canvas.getByRole('button', { name: 'Zapsat vybrané' }))
    await expect(args.onSubmit).toHaveBeenCalledWith(['greek-yogurt'], 1)
    await userEvent.click(canvas.getByRole('button', { name: 'Zpět' }))
    await expect(args.onBack).toHaveBeenCalledOnce()
  },
}

export const Piti: Story = {
  name: 'Type=Pití',
  args: { type: 'drink', selected: ['still-water'], portions: 1, search: '' },
  play: async ({ canvas }) => {
    const drinkTab = canvas.getByRole('tab', { name: 'Pití' })
    await expect(drinkTab).toHaveAttribute('aria-selected', 'true')
    await expect(getComputedStyle(drinkTab).color).toBe('rgb(255, 255, 255)')
    await expect(getComputedStyle(canvas.getByRole('tab', { name: 'Jídlo' })).color).toBe('rgb(25, 74, 138)')
    await expect(canvas.getByRole('searchbox')).toHaveAttribute('placeholder', 'Hledat nápoj…')
    await expect(canvas.queryByRole('heading', { name: 'Moje jídla' })).not.toBeInTheDocument()
    await expect(canvas.getByRole('button', { name: /Voda neperlivá/ })).toHaveAttribute('aria-pressed', 'true')
    for (const name of ['Káva s mlékem', 'Čaj neslazený', 'Pomerančový džus']) {
      await expect(canvas.getByRole('button', { name: new RegExp(name) })).toHaveAttribute('aria-pressed', 'false')
    }
    await expect(canvas.getByText('1 sklenice · 250 ml')).toBeVisible()
  },
}

export const CustomContext: Story = {
  args: {
    type: 'food',
    mealLabel: 'Snídaně',
    dayLabel: 'Včera, 6. 11.',
    selected: [],
    items: [{ id: 'oats', name: 'Ovesné vločky', detail: '50 g · 186 kcal' }],
    portionLabel: '2 hrnky · 100 g',
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Snídaně')).toBeVisible()
    await expect(canvas.getByText('Včera, 6. 11.')).toBeVisible()
    await expect(canvas.getByRole('button', { name: /Ovesné vločky/ })).toHaveAttribute('aria-pressed', 'false')
    await expect(canvas.queryByText('Řecký jogurt')).toBeNull()
    await expect(canvas.getByText('2 hrnky · 100 g')).toBeVisible()
  },
}

export const InteractiveSelection: Story = {
  render: (args) => ({
    components: { FoodAndDrinkSelector },
    setup: () => ({
      args,
      type: ref<FoodSelectorType>('food'),
      search: ref(''),
      selected: ref<string[]>(['greek-yogurt']),
      portions: ref(1),
    }),
    template: `
      <FoodAndDrinkSelector
        v-bind="args"
        v-model:type="type"
        v-model:search="search"
        v-model:selected="selected"
        v-model:portions="portions"
      />
      <output data-testid="search">{{ search }}</output>
    `,
  }),
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(canvas.getByRole('searchbox'), 'jogurt')
    await expect(canvas.getByTestId('search')).toHaveTextContent('jogurt')

    await userEvent.click(canvas.getByRole('button', { name: /Řecký jogurt/ }))
    await expect(canvas.getByRole('button', { name: /Řecký jogurt/ })).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(canvas.getByRole('button', { name: /Vejce vařené/ }))
    await expect(canvas.getByRole('button', { name: /Vejce vařené/ })).toHaveAttribute('aria-pressed', 'true')

    const plus = canvas.getByRole('button', { name: 'Přidat porci' })
    await userEvent.click(plus)
    await userEvent.click(plus)
    await expect(canvas.getByText('3 porce · 450 g')).toBeVisible()
    await userEvent.click(plus)
    await userEvent.click(plus)
    await expect(canvas.getByText('5 porcí · 750 g')).toBeVisible()
    const minus = canvas.getByRole('button', { name: 'Ubrat porci' })
    for (let i = 0; i < 4; i++) await userEvent.click(minus)
    await expect(canvas.getByText('1 porce · 150 g')).toBeVisible()
    await expect(minus).toBeDisabled()

    await userEvent.click(canvas.getByRole('button', { name: 'Zapsat vybrané' }))
    await expect(args.onSubmit).toHaveBeenCalledWith(['boiled-egg'], 1)

    await userEvent.click(canvas.getByRole('tab', { name: 'Pití' }))
    await expect(canvas.getByRole('tab', { name: 'Pití' })).toHaveAttribute('aria-selected', 'true')
    await expect(canvas.getByRole('searchbox')).toHaveAttribute('placeholder', 'Hledat nápoj…')
    await expect(canvas.getByRole('button', { name: /Káva s mlékem/ })).toBeVisible()
    await expect(canvas.getByText('1 sklenice · 250 ml')).toBeVisible()
  },
}
