import { Link } from 'react-router';
import {ROUTES} from "../../routes.ts";

interface BreadcrumbProps {
  pageTitle: string;
  onBack?: () => void;
}

const PageBreadcrumb: React.FC<BreadcrumbProps> = ({ pageTitle, onBack }) => {
  return (
    <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="بازگشت"
            className="inline-flex size-8 items-center border border-gray-200 dark:border-white/10 justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-800 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-white/90 transition-transform duration-200 hover:scale-110 active:scale-80 "
          >
            <svg className="fill-current" width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M17.4175 9.9986C17.4178 10.1909 17.3446 10.3832 17.198 10.53L12.2013 15.5301C11.9085 15.8231 11.4337 15.8233 11.1407 15.5305C10.8477 15.2377 10.8475 14.7629 11.1403 14.4699L14.8604 10.7472L3.33301 10.7472C2.91879 10.7472 2.58301 10.4114 2.58301 9.99715C2.58301 9.58294 2.91879 9.24715 3.33301 9.24715L14.8549 9.24715L11.1403 5.53016C10.8475 5.23717 10.8477 4.7623 11.1407 4.4695C11.4336 4.1767 11.9085 4.17685 12.2013 4.46984L17.1588 9.43049C17.3173 9.568 17.4175 9.77087 17.4175 9.99715C17.4175 9.99763 17.4175 9.99812 17.4175 9.9986Z"
              />
            </svg>
          </button>
        )}
        <h2 className="text-xl font-semibold text-gray-800 dark:text-white/90" x-text="pageName">
          {pageTitle}
        </h2>
      </div>
      <nav>
        <ol className="flex items-center gap-1.5">
          <li>
            <div className="inline-flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400">
              
            {pageTitle}
              
              <svg
                className="stroke-current"
                width="17"
                height="16"
                viewBox="0 0 17 16"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M6.0765 12.667L10.2432 8.50033L6.0765 4.33366"
                  stroke=""
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </li>
          <li className="text-sm text-gray-800 dark:text-white/90">
            <Link to={ROUTES.home} >
              داشبورد
            </Link>
          </li>
        </ol>
      </nav>
    </div>
  );
};

export default PageBreadcrumb;
