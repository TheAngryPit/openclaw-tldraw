export async function choose(page,label,option){
  const picker=page.locator('[data-picker="'+label+'"]:visible').first()
  await picker.locator('button:visible').first().click()
  await page.getByText(option,{exact:true}).filter({visible:true}).last().click()
  await picker.locator('button:enabled').filter({hasText:option}).first().waitFor()
}
