//! Local tick bench only. Forward the account slice after the two legacy crank accounts.
use anchor_lang::{
    prelude::*,
    solana_program::{entrypoint, instruction::Instruction, program::invoke},
};
entrypoint!(forward);
fn forward(
    program: &Pubkey,
    a: &[AccountInfo],
    data: &[u8],
) -> anchor_lang::solana_program::entrypoint::ProgramResult {
    // The localhost fixture loads this binary at Magic and VRF too. Acknowledge
    // the schedule CPI only. This does not simulate execution by Hydra.
    if *program == pubkey!("Magic11111111111111111111111111111111111111") {
        return Ok(());
    }
    let ix = Instruction {
        program_id: *a[2].key,
        accounts: a[3..]
            .iter()
            .map(|v| {
                if v.is_writable {
                    AccountMeta::new(*v.key, false)
                } else {
                    AccountMeta::new_readonly(*v.key, false)
                }
            })
            .collect(),
        data: data.to_vec(),
    };
    invoke(&ix, &a[2..])
}
