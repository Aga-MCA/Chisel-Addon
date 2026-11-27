//@ts-check
import { BlockPermutation, BlockTypes, EquipmentSlot, GameMode, system, world } from '@minecraft/server';
import { BlockList, Manager, StateBlock } from './classes.js';
import { damage_item } from './functions.js';
import { COLORS, OLD_NAME } from './lib.js';
import { BlockType } from '@minecraft/server';

/**@typedef {import('./classes.js').States}States*/
/**@typedef {import('@minecraft/server').Block}Block*/

export const CHISEL_BLOCKS = new Manager([
	new BlockList(
		[
			'minecraft:redstone_lamp',
			new StateBlock('aga_chisel:redstone_lamp_square', {
				'redstone:active': false,
			}),
		],
		'tile.redstone_lamp.name',
	),
	new BlockList(
		[
			'minecraft:lit_redstone_lamp',
			new StateBlock('aga_chisel:redstone_lamp_square', {
				'redstone:active': true,
			}),
		],
		'tile.lit_redstone_lamp.name',
	),
]);

/**@param {Block}block@param {States|undefined}states*/
function hasStates(block, states) {
	if (!states) return true;
	const blockStates = block.permutation.getAllStates();
	return Object.entries(states).every(v => blockStates[v[0]] === v[1]);
}

/**@param {Block}block@param {import('@minecraft/server').ItemStack}item@param {import('@minecraft/server').Player}player*/
export default function chisel(block, item, player) {
	if (!CHISEL_BLOCKS.includes(block)) return false;
	let blockData = /**@type {import('./classes.js').BlockData|null}*/ (null);
	/**@type {[boolean, ...string[]]}*/
	// @ts-ignore string
	const [active, ...chisel_data] = JSON.parse(item.getDynamicProperty('aga_chisel:data') || 'null') ?? [false];
	if (active) {
		const id = chisel_data.find(b => b && CHISEL_BLOCKS.getItemInList(block, b));
		if (id) {
			blockData = BlockList.BlockListItemToData(
				/**@type {import('./classes.js').BlockListItem}*/ (CHISEL_BLOCKS.getList(block)?.getItem(id)),
			);
		}
	}
	if (!blockData) blockData = CHISEL_BLOCKS.getNext(block);
	if (!blockData) return;

	const blockId = blockData[0];
	const states = blockData[1];
	if (blockId == block.typeId && hasStates(block, states)) return;
	system.run(() => {
		block.setPermutation(BlockPermutation.resolve(blockId, states));
		block.dimension.playSound('block.stonecutter.use', block.location, {
			pitch: 1.4,
			volume: 0.6,
		});

		if (player.getGameMode() === GameMode.Creative) return;

		const equippement = player.getComponent('equippable');

		const newItem = damage_item(item);
		equippement?.setEquipment(EquipmentSlot.Mainhand, newItem);
		if (!newItem) {
			player.playSound('random.break', {
				volume: 1,
				pitch: 1,
			});
		}
	});
}

/**@param {Block}block@param {import('@minecraft/server').ItemStack|undefined}item@param {import('@minecraft/server').Player}player*/
export function copyChisel(block, item, player) {
	if (!item) return;
	if (!item.hasTag('addon:chisel')) return;
	for (let i = 0; i < CHISEL_BLOCKS.length; i++) {
		const list = CHISEL_BLOCKS.get(i);
		if (!list.includes(block)) continue;
		// @ts-ignore string
		const data = JSON.parse(item.getDynamicProperty('aga_chisel:data') || 'null') ?? [false, ...Array(CHISEL_BLOCKS.length).fill(null)];
		data[i + 1] = block.typeId;
		data[0] = true;
		setChiselData(item, player, data);
		break;
	}
}
/**@param {import('@minecraft/server').ItemStack}item@param {import('@minecraft/server').Player}player@param {[boolean, ...string[]]}data*/
export function setChiselData(item, player, data) {
	system.run(() => {
		if (data[0])
			item.setLore(
				data
					.filter(d => typeof d === 'string')
					.map(id => ({ rawtext: [{ text: '§5- ' }, { translate: blockTranslate(id) }, { text: '§r' }] })),
			);
		else item.setLore();
		item.setDynamicProperty('aga_chisel:data', JSON.stringify(data));
		player.getComponent('equippable')?.setEquipment(EquipmentSlot.Mainhand, item);
	});
}
/**@param {string}id*/
export function blockTranslate(id) {
	return BlockTypes.get(id)?.localizationKey;
}

world.afterEvents.worldLoad.subscribe(() => {
	const addonBlocks = BlockTypes.getAll()
		.filter(b => b.id.startsWith('aga_chisel:'))
		.map(b => b.id)
		.sort();
	/**@param {string}name*/
	const loadChiselBlocks = (name, postfix = '', post = '', tileName = '') => {
		const fullname = `${name}${postfix}`;
		CHISEL_BLOCKS.push(
			new BlockList(
				[`minecraft:${fullname}`, ...addonBlocks.filter(b => b.startsWith(`aga_chisel:${name}${post}_`))],
				`tile.${tileName || fullname}.name`,
			),
		);
	};
	/**@param {string}name@param {string[]}variant*/
	const loadChiselVariantBlocks = (name, variant, oldTileVariants = variant) => {
		for (const v of variant) {
			const fullname = `${v}_${name}`;
			CHISEL_BLOCKS.push(
				new BlockList(
					[`minecraft:${fullname}`, ...addonBlocks.filter(b => b.startsWith(`aga_chisel:${fullname}_`))],
					`tile.${oldTileVariants.includes(v) ? `${name}.${OLD_NAME[v] ?? v}` : fullname}.name`,
				),
			);
		}
	};
	loadChiselBlocks('obsidian');
	loadChiselBlocks('glowstone');
	loadChiselBlocks('dirt');
	loadChiselBlocks('emerald', '_block');
	loadChiselBlocks('redstone', '_block');
	loadChiselBlocks('lapis', '_block');
	loadChiselBlocks('iron', '_block');
	loadChiselBlocks('gold', '_block');
	loadChiselBlocks('diamond', '_block');
	loadChiselBlocks('copper', '_block');
	loadChiselBlocks('coal', '_block');
	loadChiselBlocks('brick', '_block', 's');
	loadChiselBlocks('cobblestone');
	loadChiselBlocks('diorite', undefined, undefined, 'stone.diorite');
	CHISEL_BLOCKS.push(
		new BlockList(
			[
				'minecraft:stone_bricks',
				'minecraft:cracked_stone_bricks',
				'minecraft:chiseled_stone_bricks',
				...addonBlocks.filter(b => b.startsWith('aga_chisel:stone_')),
			],
			'tile.stonebrick.name',
		),
	);
	loadChiselVariantBlocks('concrete', COLORS);
	loadChiselBlocks('andesite', undefined, undefined, 'stone.andesite');
	loadChiselBlocks('granite', undefined, undefined, 'stone.granite');
	loadChiselBlocks('sandstone', undefined, undefined, 'sandstone.default');
	loadChiselBlocks('red_sandstone', undefined, undefined, 'red_sandstone.default');
});
