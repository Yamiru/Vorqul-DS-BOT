/*!
 * Vorqul DS BOT
 * Author:  Yamiru
 * Email:   soulstrikedevs@gmail.com
 * Project: https://vorqul.com
 * Repo:    https://github.com/Yamiru/Vorqul-DS-BOT
 *
 * Copyright (c) Yamiru.com All rights reserved.
 * Proprietary software. Reading and running this file is permitted only as
 * stated in LICENSE. Copying, modification, and redistribution are prohibited.
 * Keep this header and LICENSE intact.
 */

import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  GuildMember
} from 'discord.js';
import { EmbedHelper } from '../../../utils/embedHelper.js';
import { Jail } from '../../../utils/models.js';
import type { Command } from '../../types.js';
import { logger } from '../../../utils/logger.js';

const JAIL_ROLE = 'Jailed';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('unjail')
    .setDescription('Release a member from jail and restore their previous roles')
    .addUserOption(o => o.setName('user').setDescription('Member to release').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  category: 'moderation',
  guildOnly: true,
  permissions: [PermissionFlagsBits.ModerateMembers],
  botPermissions: [PermissionFlagsBits.ManageRoles],

  execute: async (interaction: ChatInputCommandInteraction) => {
    await interaction.deferReply();
    const target = interaction.options.getUser('user', true);

    const record: any = await Jail.findOne({ guildId: interaction.guildId!, userId: target.id });
    if (!record) {
      await interaction.editReply({ embeds: [EmbedHelper.error('Error', 'This member is not jailed.')] });
      return;
    }

    const member = await interaction.guild!.members.fetch(target.id).catch(() => null) as GuildMember | null;
    if (member) {
      const jailRole = interaction.guild!.roles.cache.find(r => r.name === JAIL_ROLE);
      const me = interaction.guild!.members.me!;
      const restore: string[] = (record.roles || []).filter((rid: string) => {
        const r = interaction.guild!.roles.cache.get(rid);
        return r && !r.managed && r.position < me.roles.highest.position;
      });
      try {
        const managed = member.roles.cache.filter(r => r.managed).map(r => r.id);
        await member.roles.set([...restore, ...managed], 'Unjailed');
      } catch {
        let freed = false;
        if (jailRole) {
          try {
            await member.roles.remove(jailRole.id);
            freed = true;
          } catch (error) {
            logger.debug('unjail: suppressed error', error);
          }
        }
        if (!freed) {
          // Keep the record: deleting it now would lose the saved roles for good while the member stays jailed.
          await interaction.editReply({ embeds: [EmbedHelper.error('Error', 'I could not restore the roles or remove the jail role. The member is still jailed, try again after fixing my role position.')] });
          return;
        }
      }
    }

    await Jail.remove({ guildId: interaction.guildId!, userId: target.id });

    await interaction.editReply({
      embeds: [EmbedHelper.success(`🔓 ${target.tag} released`, 'Their previous roles have been restored.')]
    });
  }
};

export default command;
