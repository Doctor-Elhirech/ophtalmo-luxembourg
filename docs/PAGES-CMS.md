# Edit the website in Pages CMS

Pages CMS is a browser editor for the practice website. Astro builds the pages and Vercel hosts them. Pages CMS saves each edit to GitHub.

## Connect it for the first time

1. Review and commit the CMS changes, then **push the review branch to GitHub first**. Pages CMS reads its settings from the branch on GitHub.
2. Open [Pages CMS](https://app.pagescms.org/) and sign in with a GitHub account that can manage the website repository. Install the Pages CMS GitHub App for **only this repository**. Choose the repository and open the review branch in the branch menu.
3. Confirm that the existing Vercel project runs `npm run build` so it processes new photos. On the review branch, change a short line on the homepage, then choose **Save**. Confirm the new commit in GitHub and the change on the Vercel **Preview** deployment. Try uploading a practice photo and creating, publishing and deleting a test page. Revert test content before merging. The Vercel project already connects to GitHub, so Pages CMS connects only to GitHub.
4. Merge the reviewed changes into `main` and check that production is **Ready** in Vercel. Open `main` in Pages CMS. A save on this branch can go live as soon as Vercel finishes rebuilding.
5. Open **Collaborators** and invite the doctor by email. An invited editor can sign in with that email. A collaborator save may use the GitHub App as the commit author, so verify that a collaborator's test save makes it through to Vercel. Check GitHub branch permissions or Vercel deployment access if the commit or deployment is blocked.

## Edit the website

- Choose a page under **Existing website pages**. Use the language menu to switch between French, English and Luxembourgish. Enter the wording for each language and choose **Save**. Use **Practice details, opening hours and links** for shared contact, hours and booking information.
- Open **Choose or replace website photos**. Select the photo you want to replace, then upload or pick an image. Clear that field to use the original. Update its description for screen readers under **Practice page and photo descriptions**. JPEG, PNG, WebP and AVIF are accepted. Remove a photo from the media library once it is no longer selected by a page or a photo field.
- In **Google review excerpts**, enter the reviewer, original Google review link and its star rating once. Enter each translated excerpt you want to display. Leaving the rating blank shows the excerpt without stars.
- To create a page, go to **Additional pages** and choose **Add a page**. Give it an editor name, fill in the three language versions, and add any text, photo, FAQ, links or booking sections you need. Choose each language's web address ending and search description. Turn on **Show on website** to publish it. Use **Add a link at the bottom of the website** to help visitors find it. **Care guides** has its own editor and appears under the eye care section.
- Turn **Show on website** off to take an additional page or care guide offline while keeping its content. Choose **Delete** to remove the entry and its three language versions. Use **Show or hide main pages** to take an original page offline or replace the homepage with a published additional page. Clearing the homepage choice restores the original. Hiding the privacy notice also pauses Google Analytics.

The live site updates after a successful Vercel build. If a save in `main` has yet to appear, check the deployment status in Vercel before saving again. A changed web address gives the page a new link, so update any links you placed in page text.

Save unfinished additional pages and guides with **Show on website** off. Before turning it on, fill in the French, English and Luxembourgish content and choose an unused **Web address ending** within that collection for each language. If Pages CMS saves a publish attempt with missing fields or a duplicate ending, the Vercel build log names the entry and the fields or endings to fix. The public site keeps serving the last successful deployment while those issues are corrected.

[Pages CMS setup guide](https://pagescms.org/docs/quick-start/) · [Invite collaborators](https://pagescms.org/docs/guides/collaborators/) · [Vercel deployment access](https://vercel.com/docs/deployments/troubleshoot-project-collaboration)
