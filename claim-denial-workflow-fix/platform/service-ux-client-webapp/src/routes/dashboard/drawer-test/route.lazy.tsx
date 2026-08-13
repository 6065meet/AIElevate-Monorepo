import { createLazyFileRoute } from '@tanstack/react-router'
import { ROUTES } from '@/src/routes/config/routeConstants'

function DrawerTestRoute() {
  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Drawer Test Content</h1>
      <p className="mb-4">
        This is a test route rendered inside the debug drawer.
      </p>
      <div className="space-y-2">
        <p>• The URL should be: /dashboard/drawer-test</p>
        <p>• This content is rendered using TanStack Router</p>
        <p>• Press Escape or click outside to close the drawer</p>
      </div>
      <p>
        Lorem ipsum dolor sit amet, consectetur adipiscing elit. Curabitur
        vulputate velit ut nunc finibus porttitor. Integer cursus posuere nisi
        in vehicula. Cras efficitur consequat nibh, et pellentesque mauris
        aliquet id. Phasellus non blandit nisl. Sed placerat ante sit amet velit
        pretium sodales. Pellentesque consequat mollis tortor eget auctor. Etiam
        maximus ullamcorper nunc, vel tristique elit. Aliquam justo lectus,
        laoreet id leo eget, condimentum suscipit nisl. In sapien arcu, molestie
        et est quis, vulputate viverra metus. Curabitur ac nulla at erat
        malesuada lobortis sed nec nibh. Nam in facilisis leo. Pellentesque eget
        mi eu augue condimentum vestibulum ut at metus. Proin maximus dui nec
        accumsan lobortis. Nam et nulla pulvinar, faucibus sem non, tristique
        ipsum. Praesent tellus urna, fringilla eu libero et, lobortis vehicula
        risus. Cras rutrum augue a magna rhoncus porta. Nulla et nulla sit amet
        justo commodo tincidunt eget eu ligula. Ut malesuada lectus finibus,
        congue justo posuere, vestibulum velit. Vivamus convallis, ex eget
        tincidunt imperdiet, augue mi cursus purus, eu iaculis sem dui ut
        sapien. Vestibulum eget nisl ac neque tincidunt pellentesque a efficitur
        sapien. Nulla lorem velit, ultricies convallis ligula porttitor, feugiat
        convallis est. Nullam eleifend lobortis nisl, at blandit massa congue
        nec. Donec a leo in sem varius dapibus sed sit amet lorem. Curabitur et
        egestas mauris. Nunc ac mi ipsum. Praesent vel pretium elit. Aenean
        euismod nulla in justo porta, tempus fermentum erat laoreet. Nam
        fermentum rhoncus nunc non sodales. Suspendisse mattis fermentum arcu
        vitae imperdiet. Vestibulum sodales, massa non pulvinar facilisis, velit
        sem dignissim purus, sit amet lacinia dui nibh a ex. Fusce ac dolor
        aliquam dolor tristique dictum at ac orci. Maecenas et dolor libero.
        Fusce suscipit est eget ex suscipit, ut cursus est convallis. Fusce
        dapibus porttitor nunc, maximus convallis magna tristique quis. Nunc in
        diam mattis, luctus purus ut, accumsan turpis. Donec tellus nibh,
        fringilla ac leo a, imperdiet mollis lectus. Vivamus non dictum ligula.
        Cras aliquam, nulla vitae rhoncus vulputate, quam ipsum mattis tellus,
        vel suscipit nulla ante id justo. Quisque et euismod nulla. Sed vel
        felis odio. Aenean molestie et orci a condimentum. Duis tellus elit,
        blandit vitae odio accumsan, commodo ullamcorper enim. Praesent
        consectetur orci eget risus vulputate vulputate. Morbi tristique dui et
        arcu facilisis pharetra. Fusce sodales suscipit neque, sed bibendum mi
        tincidunt id. Nullam non interdum ligula, ac luctus neque. Vestibulum
        vel diam pellentesque, ullamcorper enim nec, commodo leo. Phasellus
        vestibulum metus gravida dui porta, vitae dignissim felis vestibulum.
        Aenean non erat dictum, rutrum dolor nec, lacinia justo. Cras dictum
        magna at nisi cursus, et venenatis augue vehicula. Nam tincidunt
        imperdiet orci nec pretium. Nullam maximus, nibh aliquet iaculis
        posuere, quam lorem suscipit purus, in condimentum sapien massa
        tincidunt nulla. Duis sed semper eros, sit amet egestas nisl. Nullam
        accumsan nunc ac lectus consequat viverra. In sagittis est ut nunc
        scelerisque mattis. Duis consequat viverra ultricies. In fringilla
        dapibus eros, et rhoncus enim egestas eu.
      </p>
      <p>
        Lorem ipsum dolor sit amet, consectetur adipiscing elit. Curabitur
        vulputate velit ut nunc finibus porttitor. Integer cursus posuere nisi
        in vehicula. Cras efficitur consequat nibh, et pellentesque mauris
        aliquet id. Phasellus non blandit nisl. Sed placerat ante sit amet velit
        pretium sodales. Pellentesque consequat mollis tortor eget auctor. Etiam
        maximus ullamcorper nunc, vel tristique elit. Aliquam justo lectus,
        laoreet id leo eget, condimentum suscipit nisl. In sapien arcu, molestie
        et est quis, vulputate viverra metus. Curabitur ac nulla at erat
        malesuada lobortis sed nec nibh. Nam in facilisis leo. Pellentesque eget
        mi eu augue condimentum vestibulum ut at metus. Proin maximus dui nec
        accumsan lobortis. Nam et nulla pulvinar, faucibus sem non, tristique
        ipsum. Praesent tellus urna, fringilla eu libero et, lobortis vehicula
        risus. Cras rutrum augue a magna rhoncus porta. Nulla et nulla sit amet
        justo commodo tincidunt eget eu ligula. Ut malesuada lectus finibus,
        congue justo posuere, vestibulum velit. Vivamus convallis, ex eget
        tincidunt imperdiet, augue mi cursus purus, eu iaculis sem dui ut
        sapien. Vestibulum eget nisl ac neque tincidunt pellentesque a efficitur
        sapien. Nulla lorem velit, ultricies convallis ligula porttitor, feugiat
        convallis est. Nullam eleifend lobortis nisl, at blandit massa congue
        nec. Donec a leo in sem varius dapibus sed sit amet lorem. Curabitur et
        egestas mauris. Nunc ac mi ipsum. Praesent vel pretium elit. Aenean
        euismod nulla in justo porta, tempus fermentum erat laoreet. Nam
        fermentum rhoncus nunc non sodales. Suspendisse mattis fermentum arcu
        vitae imperdiet. Vestibulum sodales, massa non pulvinar facilisis, velit
        sem dignissim purus, sit amet lacinia dui nibh a ex. Fusce ac dolor
        aliquam dolor tristique dictum at ac orci. Maecenas et dolor libero.
        Fusce suscipit est eget ex suscipit, ut cursus est convallis. Fusce
        dapibus porttitor nunc, maximus convallis magna tristique quis. Nunc in
        diam mattis, luctus purus ut, accumsan turpis. Donec tellus nibh,
        fringilla ac leo a, imperdiet mollis lectus. Vivamus non dictum ligula.
        Cras aliquam, nulla vitae rhoncus vulputate, quam ipsum mattis tellus,
        vel suscipit nulla ante id justo. Quisque et euismod nulla. Sed vel
        felis odio. Aenean molestie et orci a condimentum. Duis tellus elit,
        blandit vitae odio accumsan, commodo ullamcorper enim. Praesent
        consectetur orci eget risus vulputate vulputate. Morbi tristique dui et
        arcu facilisis pharetra. Fusce sodales suscipit neque, sed bibendum mi
        tincidunt id. Nullam non interdum ligula, ac luctus neque. Vestibulum
        vel diam pellentesque, ullamcorper enim nec, commodo leo. Phasellus
        vestibulum metus gravida dui porta, vitae dignissim felis vestibulum.
        Aenean non erat dictum, rutrum dolor nec, lacinia justo. Cras dictum
        magna at nisi cursus, et venenatis augue vehicula. Nam tincidunt
        imperdiet orci nec pretium. Nullam maximus, nibh aliquet iaculis
        posuere, quam lorem suscipit purus, in condimentum sapien massa
        tincidunt nulla. Duis sed semper eros, sit amet egestas nisl. Nullam
        accumsan nunc ac lectus consequat viverra. In sagittis est ut nunc
        scelerisque mattis. Duis consequat viverra ultricies. In fringilla
        dapibus eros, et rhoncus enim egestas eu.
      </p>
    </div>
  )
}

export const Route = createLazyFileRoute(ROUTES.DASHBOARD_DRAWER_TEST)({
  component: DrawerTestRoute
})
